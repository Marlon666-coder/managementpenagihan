"""Merekam langkah-langkah tutorial dari aplikasi (mode demo) -> vid/steps.json + JPEG per langkah"""
import asyncio, json, os
from playwright.async_api import async_playwright
B = 'http://localhost:8765/index.html'
OUT = '/home/claude/test/vid'
os.makedirs(OUT, exist_ok=True)
steps = []

HL = """([sel,pad])=>{document.querySelectorAll('.__hl').forEach(x=>x.remove()); if(!sel) return 0; const el=document.querySelector(sel); if(!el) return 0;
 el.scrollIntoView({block:'center', inline:'nearest'}); const r=el.getBoundingClientRect(); const d=document.createElement('div'); d.className='__hl';
 d.style.cssText=`position:fixed;left:${r.left-pad}px;top:${r.top-pad}px;width:${r.width+2*pad}px;height:${r.height+2*pad}px;border:3px solid #f5b301;border-radius:12px;box-shadow:0 0 0 9999px rgba(8,18,36,.38),0 0 20px 5px rgba(245,179,1,.75);z-index:99999;pointer-events:none`;
 document.body.appendChild(d); return [r.left,r.top,r.width,r.height];}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 720}, device_scale_factor=1)
        await ctx.add_init_script("localStorage.setItem('metha_mode','demo');localStorage.setItem('metha_tut_never','1');localStorage.setItem('metha_simple','1')")
        pg = await ctx.new_page()
        await pg.add_style_tag(content='*{scroll-behavior:auto!important}') if False else None
        chapter = {'title': ''}

        async def shot(caption, sel=None, hold=None, pad=6):
            ok = await pg.evaluate(HL, [sel, pad])
            if sel and not ok: print('!! highlight not found', sel)
            await pg.wait_for_timeout(350)
            f = f'{OUT}/s{len(steps):03d}.jpg'
            await pg.screenshot(path=f, type='jpeg', quality=92)
            await pg.evaluate("document.querySelectorAll('.__hl').forEach(x=>x.remove())")
            steps.append({'img': f, 'caption': caption, 'chapter': chapter['title'], 'hold': hold or max(3.2, len(caption) / 15), 'hl': ok if isinstance(ok, list) else None})

        def chap(t): chapter['title'] = t; steps.append({'title': t})
        async def go(h): await pg.goto(B + h); await pg.wait_for_timeout(900)

        await pg.goto(B); await pg.wait_for_selector('#lu')
        await pg.fill('#lu', 'admin'); await pg.fill('#lp', 'admin123'); await pg.click('button[type=submit]'); await pg.wait_for_timeout(2200)
        # data contoh untuk usaha pemborong
        await pg.evaluate("""()=>{ Svc.saveProduct({kind:'barang',name:'Semen Tonasa 50 kg',unit:'sak',price:90000,cost:78000,taxId:'tx0',status:'Aktif'});
          Svc.saveProduct({kind:'jasa',name:'Pekerjaan pengecoran',unit:'m3',price:1250000,taxId:'tx0',status:'Aktif'}); }""")
        await go('#/dasbor')

        chap('Mengenal tampilan')
        await shot('Ini Dasbor: ringkasan tagihan, pembayaran yang masuk, dan sisa piutang.', '.hero')
        await shot('Menu di kiri hanya berisi pekerjaan inti supaya tidak membingungkan.', '.nav', pad=2)
        await shot('Butuh fitur lain? Klik "Tampilkan semua menu". Klik lagi untuk kembali ringkas.', '#simple-btn')
        await shot('Tombol "+ Buat" di kanan atas adalah jalan pintas membuat faktur, pembayaran, atau pelanggan.', '#create-btn')

        chap('Menambah pelanggan')
        await go('#/pelanggan')
        await shot('Buka menu Data Pelanggan, lalu klik "+ Tambah pelanggan".', '#add')
        await pg.click('#add'); await pg.wait_for_timeout(500)
        await pg.fill('.modal [name=name]', 'Dinas PU Kabupaten Malinau'); await pg.fill('.modal [name=pic]', 'Ibu Ratna'); await pg.fill('.modal [name=wa]', '081234567890')
        await shot('Isi nama pelanggan, nama kontak, dan nomor WhatsApp. Kolom lain boleh dikosongkan.', '.modal .modal-b', pad=0)
        await shot('Klik "Simpan".', '.modal .btn.primary')
        await pg.locator('.modal .btn.primary').last.click(); await pg.wait_for_timeout(900)
        cid = await pg.evaluate("DB.s.customers.find(c=>c.name==='Dinas PU Kabupaten Malinau').id")
        await shot('Pelanggan tersimpan. Pelanggan baru juga bisa ditambahkan langsung dari form faktur.', None, hold=3.2)

        chap('Membuat faktur')
        await go('#/faktur')
        await shot('Buka menu Faktur Penagihan, lalu klik "+ Buat faktur".', '.page-head a.btn.primary')
        await go('#/faktur/baru')
        await shot('Pilih pelanggan. Belum ada di daftar? Klik "+ Baru" di sebelahnya.', '.field:has(#cust)')
        await pg.evaluate(f"(()=>{{const s=document.querySelector('#cust'); s.value='{cid}'; s.dispatchEvent(new Event('change',{{bubbles:true}}));}})()"); await pg.wait_for_timeout(500)
        await shot('Tanggal jatuh tempo terisi otomatis dari termin pelanggan.', '#due')
        d = pg.locator('#items [data-f=desc]').first
        await d.fill('Pekerjaan pengecoran'); await pg.wait_for_timeout(300)
        await pg.locator('#items [data-f=qty]').first.fill('12'); await pg.wait_for_timeout(300)
        await shot('Ketik nama barang atau jasa: harganya terisi otomatis. Lalu isi jumlahnya.', '#items .items-tbl', pad=4)
        await pg.click('#items [data-add]'); await pg.wait_for_timeout(300)
        await pg.locator('#items [data-f=desc]').nth(1).fill('Semen Tonasa 50 kg'); await pg.wait_for_timeout(200)
        await pg.locator('#items [data-f=qty]').nth(1).fill('40'); await pg.wait_for_timeout(300)
        await shot('Klik "+ Tambah baris" untuk barang berikutnya. Totalnya dihitung otomatis.', '#items', pad=4)
        await shot('Periksa totalnya, lalu klik "Simpan & terbitkan faktur".', '#save-issue')
        await pg.click('#save-issue'); await pg.wait_for_timeout(500)
        await shot('Faktur yang sudah terbit dikunci dan mendapat nomor resmi. Klik "Terbitkan".', '.modal .btn.primary')
        await pg.locator('.modal .btn.primary').last.click(); await pg.wait_for_timeout(1200)
        await shot('Faktur sudah terbit. Semua tombol yang dibutuhkan ada di bagian atas halaman ini.', '.page-head', pad=4)

        chap('Mengirim faktur')
        await shot('"Cetak / PDF" untuk mengunduh atau mencetak faktur.', '[data-a=pdf]')
        await pg.click('[data-a=pdf]'); await pg.wait_for_timeout(2200)
        await shot('PDF sudah lengkap dengan kop surat, rekening, tanda tangan, dan kode QR.', None, hold=4)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        await shot('"Kirim WhatsApp" membuka WhatsApp dengan pesan tagihan yang sudah terisi, tinggal kirim.', 'a[href^="https://wa.me"]')

        chap('Mencatat pembayaran')
        await shot('Saat pelanggan membayar, klik "Catat pembayaran".', '[data-a=qpay]')
        await pg.click('[data-a=qpay]'); await pg.wait_for_timeout(600)
        await shot('Klik "Lunas" bila dibayar penuh, atau ketik nominal bila dicicil.', '.modal [data-amt]')
        await shot('Periksa tanggal dan rekening tujuan, lampirkan bukti transfer bila ada.', '.modal #qpf', pad=2)
        await shot('Klik "Simpan pembayaran".', '.modal .btn.primary')
        await pg.locator('.modal .btn.primary').last.click(); await pg.wait_for_timeout(1300)
        await shot('Status faktur otomatis menjadi LUNAS dan kwitansi dibuat otomatis.', '.page-head', pad=4)
        await go('#/faktur')
        await shot('Dari daftar faktur pun bisa langsung klik "Bayar" di baris faktur yang dibayar.', '[data-qp]')

        chap('Memantau piutang')
        await go('#/notifikasi')
        await shot('Notifikasi: tagihan yang hampir atau sudah lewat jatuh tempo, lengkap dengan tombol WhatsApp.', None, hold=4)
        await go('#/piutang')
        await shot('Piutang Pelanggan: siapa yang masih berutang dan berapa jumlahnya.', None, hold=3.6)
        await go('#/laporan')
        await shot('Laporan: pilih jenis laporan dan periode, lalu unduh PDF atau Excel.', None, hold=3.6)

        chap('Bantuan')
        await go('#/bantuan')
        await shot('Lupa caranya? Buka "Bantuan & Tutorial" kapan saja untuk video dan panduan langkah demi langkah.', '.nav a[href="#/bantuan"]', hold=5)
        await b.close()
    json.dump(steps, open(f'{OUT}/steps.json', 'w'), indent=1, ensure_ascii=False)
    print(len(steps), 'steps')
asyncio.run(main())
