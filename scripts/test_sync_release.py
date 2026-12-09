import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location('sync', Path(__file__).with_name('sync-release.py'))
sync = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync)


def fixture(version='1.5.7', manifest_version=None):
    files = {'manifest.json': json.dumps({'version': manifest_version or version}).encode(),
             'campaigns.json': (sync.ROOT / 'campaigns.json').read_bytes(),
             'telemetry-build.json': b'{"mode":"pilot","environment":"pilot"}',
             'privacy.html': b'<h1>Current privacy notice</h1>'}
    metadata = {'version': version, 'source': {'repository': 'https://github.com/' + sync.REPO + '.git', 'commit': 'a' * 40},
                'files_sha256': {name: hashlib.sha256(data).hexdigest() for name, data in files.items()}}
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w') as archive:
        for name, data in files.items():
            archive.writestr('dist/' + name, data)
        archive.writestr('release.json', json.dumps(metadata))
        archive.writestr('INSTALL.md', 'Install instructions')
    data = buffer.getvalue()
    name = f'click-for-syria-{version}.zip'
    checksum = f'{hashlib.sha256(data).hexdigest()}  {name}\n'
    release = {'tag_name': 'v' + version, 'draft': False, 'prerelease': False,
               'assets': [{'name': name}], 'published_at': '2026-12-08T00:00:00Z'}
    return release, data, checksum


class SyncTests(unittest.TestCase):
    def test_checksum_mismatch(self):
        release, data, checksum = fixture()
        with self.assertRaisesRegex(ValueError, 'checksum'):
            sync.validate_release(release, data + b'x', checksum)

    def test_manifest_mismatch(self):
        with self.assertRaisesRegex(ValueError, 'Manifest version'):
            sync.validate_release(*fixture(manifest_version='1.5.6'))

    def test_unpublished_rejected(self):
        for field in ['draft', 'prerelease']:
            release, data, checksum = fixture()
            release[field] = True
            with self.assertRaisesRegex(ValueError, 'published'):
                sync.validate_release(release, data, checksum)

    def test_update_is_consistent_and_idempotent(self):
        release, data, checksum = fixture()
        info, privacy = sync.validate_release(release, data, checksum)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'assets').mkdir()
            (root / 'index.html').write_text((sync.ROOT / 'index.html').read_text())
            sync.apply_release(root, info, privacy, data)
            html = (root / 'index.html').read_text()
            self.assertEqual(html.count('<span data-extension-version>1.5.7</span>'), 5)
            self.assertEqual(html.count('downloads/click-for-syria-1.5.7.zip'), 1)
            self.assertIn('Version 1.5.6 sends action counts', html)
            self.assertEqual(html.count('<option>1.5.7</option>'), 1)
            self.assertEqual((root / 'campaigns.json').read_bytes(), (sync.ROOT / 'campaigns.json').read_bytes())
            self.assertEqual(html.count('class="service-action">Email draft available'), sum(
                bool(c.get('recipient') and c.get('emailSubject') and c.get('emailBody'))
                for c in json.loads((root / 'campaigns.json').read_bytes())))
            self.assertEqual((root / 'privacy.html').read_bytes(), privacy)
            self.assertEqual((root / info['download']).read_bytes(), data)
            self.assertEqual((root / 'assets/click-for-syria-beta.zip').read_bytes(), data)
            sync.apply_release(root, info, privacy, data)
            self.assertEqual((root / 'index.html').read_text(), html)
            with self.assertRaisesRegex(ValueError, 'downgrade'):
                sync.apply_release(root, {**info, 'version': '1.5.5'}, privacy, data)
            with self.assertRaisesRegex(ValueError, 'replaced'):
                sync.apply_release(root, {**info, 'sha256': 'bad'}, privacy, data)

    def test_markup_changes_fail_closed(self):
        with self.assertRaisesRegex(ValueError, 'markup'):
            sync.render_html('<html>unexpected redesign</html>', '1.5.7')


if __name__ == '__main__':
    unittest.main()
