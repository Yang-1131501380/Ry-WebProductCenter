"""1Panel shell-job entry point. Python 3.10+, MariaDB 11.8+, POSIX filesystem."""
import argparse
import datetime as dt
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess as sp
import sys
import tempfile
import time


def client(name):
    return [name, "--defaults-file=" + str(Path(os.environ["COLLAB_BACKUP_CNF"]).resolve(strict=True))]


def sql(statement):
    return sp.check_output(client('mariadb') + ['--batch', '--skip-column-names', '-e', statement], text=True).splitlines()


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as src:
        for block in iter(lambda: src.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def persist(path, writer):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        try:
            writer(tmp)
            tmp.flush()
            os.fsync(tmp.fileno())
            tmp.close()
            os.replace(tmp.name, path)
            if os.name == "nt":  # local rehearsal; Windows cannot fsync directories
                return
            fd = os.open(path.parent, os.O_DIRECTORY)
            try:
                os.fsync(fd)
            finally:
                os.close(fd)
        finally:
            tmp.close()
            Path(tmp.name).unlink(missing_ok=True)


def write(path, text):
    persist(path, lambda f: f.write(text.encode()))


def run(a):
    dest = a.dest.resolve(strict=True)
    if not a.local_rehearsal and (not os.path.ismount(dest) or sp.check_output(
            ['findmnt', '-n', '-o', 'FSTYPE', '-T', str(dest)], text=True).strip() not in ('nfs', 'nfs4')):
        raise ValueError('expected dedicated off-host NFS mount; refusing local fallback')
    server_uid, enabled = sql('SELECT @@server_uid,@@log_bin')[0].split('\t')
    if enabled != '1' or not server_uid or not re.fullmatch(r'[A-Za-z0-9_]+', a.database):
        raise ValueError('invalid source identity or binlog disabled')
    source_id = hashlib.sha256(server_uid.encode()).hexdigest()
    root = dest / source_id / a.database
    root.mkdir(parents=True, exist_ok=True)
    with (root / '.lock').open('a') as lock:
        if os.name == "nt":
            import msvcrt
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        cursor = root / 'next'
        stamp = root / 'last-archive'
        if a.job == 'full':
            name = dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ.sql.gz')
            def dump(out):
                with gzip.GzipFile(fileobj=out, mode='wb', compresslevel=1) as gz, sp.Popen(client('mariadb-dump') + [
                    '--single-transaction', '--master-data=2',
                    '--routines', '--events', '--triggers', '--hex-blob', '--databases', a.database
                ], stdout=sp.PIPE) as proc:
                    shutil.copyfileobj(proc.stdout, gz)
                    if proc.wait():
                        raise ValueError('dump failed')
            persist(root / name, dump)
            with gzip.open(root / name, 'rb') as src:
                header = src.read(128 * 1024)
            pos = re.search(rb"^-- CHANGE MASTER TO MASTER_LOG_FILE='([\w.-]+)', MASTER_LOG_POS=(\d+);", header, re.M)
            if not pos:
                raise ValueError('dump has no recovery coordinate')
            first, offset = (v.decode() for v in pos.groups())
            write(root / (name + '.sha256'), f'{digest(root / name)}  {name}\n')
            if not cursor.exists():
                write(cursor, first)
            print(f'full={name} first={first} position={offset}')
            return
        if not cursor.exists():
            raise ValueError('take first full backup before archiving')
        if a.job == 'archive':
            sql('FLUSH BINARY LOGS')
        entries = [line.split('\t') for line in sql('SHOW BINARY LOGS')]
        sizes = {row[0]: int(row[1]) for row in entries}
        if any(len(row) > 2 and row[2] != 'No' for row in entries):
            raise ValueError('encrypted binlogs require a separate keyring recovery workflow')
        logs = list(sizes)
        first = cursor.read_text().strip()
        if first not in logs:
            raise ValueError(f'archive gap at {first}; investigate expiry/reset; start new verified backup chain')
        pending = logs[logs.index(first):-1]
        age = int(time.time() - stamp.stat().st_mtime) if stamp.exists() else None
        full_time = max((f.stat().st_mtime for f in root.glob('*.sql.gz.sha256') if f.with_suffix('').is_file()), default=0)
        full_age = int(time.time() - full_time)
        print(json.dumps(dict(next=first, active=logs[-1], closed_backlog=len(pending), age_seconds=age, full_age_seconds=full_age)), flush=True)
        if a.job == 'status':
            if pending or age is None or age > 900 or full_age > 8 * 86400:
                raise ValueError('archive pending or stale')
            return
        if not a.log_dir:
            raise ValueError('archive needs --log-dir (source binlog directory)')
        for name, following in zip(pending, logs[logs.index(first)+1:]):
            prefix, n = name.rsplit('.', 1)
            if not re.fullmatch(r'[\w-]+(?:\.[\w-]+)*', prefix) or not n.isdigit() or following != f'{prefix}.{int(n)+1:0{len(n)}d}':
                raise ValueError(f'non-contiguous log after {name}')
            src, target = a.log_dir / name, root / name
            if src.stat().st_size != sizes[name]:
                raise ValueError(f'wrong or incomplete source file: {name}')
            with src.open('rb') as inp:
                expected = digest(src)
                if not target.exists():
                    persist(target, lambda out: shutil.copyfileobj(inp, out))
            if digest(target) != expected:
                raise ValueError(f'archive checksum mismatch: {name}')
            write(root / (name + '.sha256'), f'{expected}  {name}\n')
            write(cursor, following)
        write(stamp, logs[-1])
        print(f'archived={len(pending)} closed_backlog=0')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('job', choices=['full', 'archive', 'status'])
    parser.add_argument('--dest', type=Path, required=True)
    parser.add_argument('--database', required=True)
    parser.add_argument('--log-dir', type=Path)
    parser.add_argument('--local-rehearsal', action='store_true')
    try:
        run(parser.parse_args())
    except Exception as error:
        sys.exit(f'backup job failed: {error}')
