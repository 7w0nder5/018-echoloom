"""Build the release from an explicit inventory. Works in an extracted archive."""
from hashlib import sha256
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json
import posixpath
import re
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[1]
INVENTORY = 'tools/distribution.txt'
REQUIRED = {'README.md', 'README.en.md', 'package.json', 'cli.mjs',
            'docs/index.html', 'docs/offline.txt', INVENTORY}


def sha(body):
    return sha256(body).hexdigest()


def inputs():
    names = (ROOT / INVENTORY).read_text(encoding='utf8').splitlines()
    missing = REQUIRED.difference(names)
    if missing:
        raise ValueError(f'Missing required release files {sorted(missing)}')
    result = {}
    for name in names:
        path = ROOT / name
        if (not re.fullmatch(r'[A-Za-z0-9_./-]+', name) or '..' in name
                or PurePosixPath(name).is_absolute() or name in result
                or not path.resolve().is_relative_to(ROOT) or path.is_symlink()):
            raise ValueError(f'Invalid inventory entry {name!r}')
        content = path.read_bytes()
        if path.suffix != '.png':
            content = content.decode('utf8').replace('\r\n', '\n').encode()
        result[name] = content
    for folder in ['src', 'tools', 'tests', 'web', 'examples', 'rtl', 'docs', 'validation']:
        for file in (ROOT / folder).rglob('*'):
            if file.is_file() and '__pycache__' not in file.parts:
                if file.relative_to(ROOT).as_posix() not in result:
                    raise ValueError(f'Unlisted file {file}')
    for name, body in result.items():
        if name.endswith('.md'):
            for url in re.findall(r'\]\(([^)]+)\)', body.decode()):
                if url.startswith(('https://', '#')):
                    continue
                target = posixpath.normpath(posixpath.join(posixpath.dirname(name), url.split('#')[0]))
                if target not in result:
                    raise ValueError(f'Broken link in {name} to {target}')
    result['EchoLoom.html'] = result['docs/index.html']
    result['START.txt'] = result['docs/offline.txt']
    result['MANIFEST.sha256'] = ''.join(f'{sha(body)}  {k}\n' for k, body in sorted(result.items())).encode()
    return result


def main(output):
    data = inputs()
    version = json.loads(data['package.json'])['version']
    if not re.fullmatch(r'\d+\.\d+\.\d+', version):
        raise ValueError('Invalid package version')
    name = f'EchoLoom-{version}-offline.zip'
    output.mkdir(exist_ok=True, parents=True)
    archive = output / name
    checksum = output / (name + '.sha256')
    if archive.exists() or checksum.exists():
        raise FileExistsError('Choose an empty output directory')
    with TemporaryDirectory() as stage:
        path = Path(stage) / name
        with ZipFile(path, 'x') as bundle:
            for key, body in sorted(data.items()):
                info = ZipInfo(key, date_time=(2026, 12, 23, 0, 0, 0))
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                bundle.writestr(info, body, compress_type=ZIP_DEFLATED, compresslevel=9)
        dest = Path(stage) / 'check'
        with ZipFile(path) as bundle:
            if bundle.namelist() != sorted(data) or bundle.testzip() is not None:
                raise ValueError('Archive directory or CRC mismatch')
            bundle.extractall(dest)
        for key, expected in data.items():
            if (dest / key).read_bytes() != expected:
                raise ValueError(f'Content mismatch for {key}')
        for script in ('validation/audit.mjs', 'tools/examples.mjs', 'tools/evidence.mjs', 'tools/build.mjs'):
            subprocess.run(['node', script], cwd=dest, check=True)
        for key, expected in data.items():
            if (dest / key).read_bytes() != expected:
                raise ValueError(f'Build changed {key}')
        body = path.read_bytes()
        with archive.open('xb') as f:
            f.write(body)
    digest = sha(body)
    with checksum.open('xb') as f:
        f.write(f'{digest}  {name}\n'.encode())
    if checksum.read_bytes() != f'{sha(archive.read_bytes())}  {name}\n'.encode():
        raise ValueError('Written archive checksum mismatch')
    print(digest, name, len(data), 'entries', len(body), 'bytes')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
