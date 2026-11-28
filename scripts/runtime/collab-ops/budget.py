"""Run inside a fresh bounded systemd service. Sample the concurrent host load."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import time


def group(unit):
    path = subprocess.check_output(['systemctl', 'show', '-p', 'ControlGroup', '--value', unit], text=True).strip()
    if not path or path == '/':
        raise ValueError(f'no active cgroup: {unit}')
    return Path('/sys/fs/cgroup' + path)


def available():
    return int(next(s for s in Path('/proc/meminfo').read_text().splitlines() if s.startswith('MemAvailable:')).split()[1]) * 1024


a = argparse.ArgumentParser()
a.add_argument('--unit', action='append', default=[])
a.add_argument('command', nargs=argparse.REMAINDER)
args = a.parse_args()
if not args.command or args.command[0] != '--' or len(args.command) < 2:
    a.error('expected -- command [args...]')
units = {name: group(name) for name in args.unit}
self_group = Path('/sys/fs/cgroup' + next(s[3:] for s in Path('/proc/self/cgroup').read_text().splitlines() if s.startswith('0::')))
limit = (self_group / 'memory.max').read_text().strip()
if limit == 'max' or int(limit) > 1280 * 1024**2:
    sys.exit('run in a dedicated cgroup with MemoryMax <= 1280M')
peaks = dict.fromkeys(units, 0)
minimum = available()
with subprocess.Popen(args.command[1:]) as child:
    while True:
        for name, cg in units.items():
            peaks[name] = max(peaks[name], int((cg / 'memory.current').read_text()))
        minimum = min(minimum, available())
        if child.poll() is not None:
            break
        time.sleep(.2)
print(json.dumps(dict(unit_sample_peak_bytes=peaks, build_group_peak_bytes=int((self_group / 'memory.peak').read_text()),
                      host_min_available_bytes=minimum, memory_events=(self_group / 'memory.events').read_text().splitlines(), exit=child.returncode)))
sys.exit(child.returncode or (minimum < 512 * 1024**2))
