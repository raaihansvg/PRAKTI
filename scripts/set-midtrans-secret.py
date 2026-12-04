"""Run interactively: read a Sandbox server key without echoing or committing it."""
from getpass import getpass
from pathlib import Path
import os
import argparse

parser = argparse.ArgumentParser()
parser.add_argument('kind', choices=['server', 'signature'], nargs='?', default='server')
kind = parser.parse_args().kind
name = 'MIDTRANS_SERVER_KEY' if kind == 'server' else 'MIDTRANS_SIGNATURE_SECRET_KEY'
label = 'Server Key' if kind == 'server' else 'Signature Secret Key'
value = getpass(f'Midtrans Sandbox {label} (input disembunyikan): ').strip()
if len(value) < 16 or any(c.isspace() for c in value) or (kind == 'server' and not value.startswith('SB-Mid-server-')):
    raise SystemExit('Format key tidak valid. Tidak ada berkas yang diubah.')
target = Path(__file__).resolve().parents[1] / 'functions' / '.secret.local'
lines = target.read_text().splitlines() if target.exists() else []
lines = [line for line in lines if not line.startswith(name + '=')]
lines.append(name + '=' + value)
fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
with os.fdopen(fd, 'w') as handle:
    handle.write('\n'.join(lines) + '\n')
os.chmod(target, 0o600)
print('Tersimpan hanya pada functions/.secret.local (gitignored). Nilai tidak ditampilkan.')
