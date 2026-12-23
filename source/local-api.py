from pathlib import Path
import sys
sys.path.insert(0,str(Path('api').resolve()))
from server import app
from flask import send_file
@app.get('/')
def home():
    return send_file(Path('dist/index.html').resolve())
app.run(host='127.0.0.1',port=18548,threaded=True)
