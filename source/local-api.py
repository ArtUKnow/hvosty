import argparse
import os
from pathlib import Path
import sys
from urllib.parse import urlencode

from flask import redirect, request, send_file

sys.path.insert(0, str(Path('api').resolve()))
from server import app

parser = argparse.ArgumentParser()
parser.add_argument('--group', help='Подставить номер в окне выбора группы МАИ')
args = parser.parse_args()


@app.get('/')
def home():
    if args.group and 'group' not in request.args:
        return redirect('/?' + urlencode({**request.args, 'group': args.group}))
    return send_file(Path('dist/index.html').resolve())


app.run(host='127.0.0.1', port=int(os.environ.get("HV_PORT", "18548")), threaded=True)
