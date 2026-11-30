# Samples the Gundam Assemble Color lineup (page 2 of the GSI Creos catalogue rendered at 200 dpi):
# python3 -I tools/add_gundam_assemble_sample.py page-2.png check.png -> prints code: hex. Names typed from the page (image text).
import sys,statistics as st
from PIL import Image,ImageDraw
im=Image.open(sys.argv[1]).convert('RGB')
rows=[(60,625,['01','02','03','04','05','06','07','08']),(60,904,['09','10','11','12','13','14','15','16']),
(1214,356,['17','18','19','20','21','22','23','24']),(1214,625,['25','26','27','28','35','36','37','38']),(1214,904,['39','40','41','42','43','44','45']),
(330,1220,['29','30','31','32','33','34']),(330,1536,['201','202','203','204'])]
out={};chk=im.copy();d=ImageDraw.Draw(chk)
for x0,y,codes in rows:
  for i,c in enumerate(codes):
    x=x0+136*i; box=(x+50,y-18,x+110,y+18)
    px=[im.getpixel((a,b)) for a in range(box[0],box[2],2) for b in range(box[1],box[3],2)]
    h='#%02x%02x%02x'%tuple(int(st.median(p[k] for p in px)) for k in range(3)); out[c]=h
    d.rectangle(box,outline='red',width=2)
chk.save(sys.argv[2]); print(out)
