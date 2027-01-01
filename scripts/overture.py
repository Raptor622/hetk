"""Read one layer of Overture Maps open data for the Tallinn area.

Needs: pip install pyarrow shapely
The newest release is used, since old ones are removed from the server after a while.
Each layer is kept in .cache/ and downloaded once. Delete .cache/ to refresh.
"""
import os
import pathlib
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
import pyarrow.parquet as pq

BBOX = (24.50, 59.33, 24.98, 59.53)  # west, south, east, north
CACHE = pathlib.Path(__file__).resolve().parent.parent / ".cache"


def layer(theme, kind, columns, bbox=BBOX, tag=""):
    CACHE.mkdir(exist_ok=True)
    path = CACHE / f"{kind}{tag}.parquet"
    if not path.exists():
        s3 = fs.S3FileSystem(anonymous=True, region="us-west-2",
                             proxy_options=os.environ.get("HTTPS_PROXY") or None)
        release = max(d.path for d in s3.get_file_info(fs.FileSelector("overturemaps-us-west-2/release")))
        w, s, e, n = bbox
        f = pc.field
        inside = ((f("bbox", "xmax") > w) & (f("bbox", "xmin") < e)
                  & (f("bbox", "ymax") > s) & (f("bbox", "ymin") < n))
        src = f"{release}/theme={theme}/type={kind}/"
        pq.write_table(ds.dataset(src, filesystem=s3, format="parquet")
                       .to_table(columns=columns, filter=inside), path)
    return pq.read_table(path).to_pylist()
