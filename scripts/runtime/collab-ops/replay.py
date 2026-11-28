"""Verify a recovery chain and optionally emit incremental SQL (never connect to a DB)."""
import argparse
import gzip
from pathlib import Path
import re
import subprocess
import sys
from backup import digest


def verify(path):
    receipt = path.with_name(path.name + '.sha256').read_text().strip()
    if receipt != digest(path) + '  ' + path.name:
        raise ValueError(f'invalid receipt: {path.name}')


def chain(a):
    verify(a.dump)
    with gzip.open(a.dump, 'rb') as source:
        coord = re.search(rb"^-- CHANGE MASTER TO MASTER_LOG_FILE='([\w.-]+)', MASTER_LOG_POS=(\d+);", source.read(128 * 1024), re.M)
    if not coord:
        raise ValueError('missing dump coordinates')
    first, pos = (v.decode() for v in coord.groups())
    prefix, number = first.rsplit('.', 1)
    end = re.fullmatch(re.escape(prefix) + r'\.(\d+)', a.through)
    if not end or not number.isdigit() or int(end[1]) < int(number) or len(end[1]) != len(number):
        raise ValueError('end file outside dump chain')
    logs = []
    for n in range(int(number), int(end[1]) + 1):
        path = a.dump.parent / f'{prefix}.{n:0{len(number)}d}'
        verify(path)
        logs.append(path)
    if a.stop_position is not None and not (4 <= a.stop_position <= logs[-1].stat().st_size):
        raise ValueError('invalid final position')
    if len(logs) == 1 and a.stop_position is not None and a.stop_position < int(pos):
        raise ValueError('stop precedes dump')
    print(f'{first}:{pos} through {logs[-1].name}:{a.stop_position or "EOF"}, verified {len(logs)} closed logs', file=sys.stderr)
    args = ['mariadb-binlog', '--no-defaults', '--verify-binlog-checksum', '--start-position=' + pos]
    if a.stop_position is not None:
        args.append(f'--stop-position={a.stop_position}')
    subprocess.run([*args, *logs], stdout=None if a.emit_sql else subprocess.DEVNULL, check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('dump', type=Path)
    parser.add_argument('--through', required=True, help='last closed log (inclusive)')
    parser.add_argument('--stop-position', type=int, help='first excluded event position in final log')
    parser.add_argument('--emit-sql', action='store_true')
    try:
        chain(parser.parse_args())
    except Exception as error:
        sys.exit(str(error))
