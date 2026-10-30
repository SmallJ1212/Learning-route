import os
import sys
import zipfile

apk_path, www_dir, dex_dir = sys.argv[1:4]

with zipfile.ZipFile(apk_path, "a", zipfile.ZIP_DEFLATED) as archive:
    archive.writestr("assets/", b"")
    archive.writestr("assets/www/", b"")

    for root, dirs, files in os.walk(www_dir):
        relative_root = os.path.relpath(root, www_dir).replace(os.sep, "/")

        if relative_root != ".":
            for directory in sorted(dirs):
                archive.writestr(f"assets/www/{relative_root}/{directory}/", b"")

        for filename in sorted(files):
            full_path = os.path.join(root, filename)
            relative_path = os.path.relpath(full_path, www_dir).replace(os.sep, "/")
            archive.write(full_path, f"assets/www/{relative_path}")

    archive.write(os.path.join(dex_dir, "classes.dex"), "classes.dex")

print("Packed assets and classes.dex")
