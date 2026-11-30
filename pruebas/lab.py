"""Prueba del laboratorio: carga, 5 especies, GLB de referencia, ajuste, exportar GLB. Uso: python3 pruebas/lab.py"""
import os,asyncio,subprocess,time,sys
from playwright.async_api import async_playwright
D=os.path.dirname(os.path.abspath(__file__));R=os.path.dirname(D);OUT="/tmp/lab_out";os.makedirs(OUT,exist_ok=True)
async def main():
  srv=subprocess.Popen([sys.executable,"-m","http.server","8770","-d",R],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
  try:
   async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get("CHROME","/usr/bin/google-chrome"),args=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    pg=await b.new_page(viewport={"width":1200,"height":760},accept_downloads=True);errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:250]));pg.on("console",lambda m:m.type=="error" and errs.append(m.text[:250]))
    await pg.goto("http://localhost:8770/index.html");await pg.wait_for_function("window.__ok&&window.LAB&&LAB.dn",timeout=60000)
    await pg.wait_for_function("LAB.ghost",timeout=20000);print("arranca con GLB de referencia:",True)
    for n in ["Gonkoken","Atacama Titán","Stegourus","Chilesaurio","Arackar"]:
      await pg.select_option("#sp",n);await pg.wait_for_function(f"LAB.P.sp=='{n}'&&LAB.ghost",timeout=20000);await pg.wait_for_timeout(1200)
      st=await pg.inner_text("#st");print(n,"->",st.replace("\n"," | "))
      await pg.screenshot(path=f"{OUT}/{n.replace(' ','_')}.png")
    await pg.click("#ed");r=await pg.evaluate("LAB.fit()");print("ajuste:",r)
    await pg.evaluate("LAB.P.detail=2.6;LAB.rebuild()");await pg.wait_for_timeout(1500);print("alta resolución:",(await pg.inner_text("#st")).split("\n")[0])
    async with pg.expect_download(timeout=30000) as dl:
      await pg.evaluate("LAB.exportGLB()")
    d=await dl.value;path=f"{OUT}/{d.suggested_filename}";await d.save_as(path);print("GLB exportado:",d.suggested_filename,os.path.getsize(path),"bytes")
    print("errores:",errs);await b.close()
  finally: srv.terminate()
asyncio.run(main())
