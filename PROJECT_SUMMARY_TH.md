# สรุปสิ่งที่รวมได้จาก Antigravity

## ภาพรวม

พบโปรเจกต์เว็บชื่อ `software-store` อยู่ในข้อมูล Antigravity เดิม เป็นเว็บสำหรับขายโปรแกรม มีฝั่งลูกค้าและฝั่งแอดมิน ใช้ Node.js + Express เป็นหลังบ้าน และใช้ HTML/CSS/JavaScript ธรรมดาเป็นหน้าบ้าน

## โครงสร้างที่จัดรวมไว้

```text
software-store-ready/
  server.js
  package.json
  package-lock.json
  data/
    users.json
    products.json
    topups.json
    purchases.json
  public/
    index.html
    dashboard.html
    admin.html
    css/style.css
    js/api.js
    js/auth.js
    js/dashboard.js
    js/admin.js
  uploads/
    slips/
    programs/
  node_modules/
```

## API ที่มีในระบบ

- `POST /api/register` สมัครสมาชิก
- `POST /api/login` เข้าสู่ระบบ
- `POST /api/google-login` เข้าสู่ระบบด้วย Google
- `GET /api/me` ดูข้อมูลผู้ใช้ปัจจุบัน
- `POST /api/topup` อัปโหลดสลิปเติมเงิน
- `GET /api/topup/history` ประวัติเติมเงินของผู้ใช้
- `GET /api/products` รายการสินค้า
- `POST /api/purchase/:productId` ซื้อสินค้า
- `GET /api/purchases` ประวัติการซื้อ
- `GET /api/download/:purchaseId` ดาวน์โหลดไฟล์ที่ซื้อแล้ว
- `GET /api/admin/topups` รายการเติมเงินทั้งหมดสำหรับแอดมิน
- `POST /api/admin/topup/approve/:id` อนุมัติเติมเงิน
- `POST /api/admin/topup/reject/:id` ปฏิเสธเติมเงิน
- `POST /api/admin/products` เพิ่มสินค้า
- `PUT /api/admin/products/:id` แก้ไขสินค้า
- `DELETE /api/admin/products/:id` ลบสินค้า
- `GET /api/admin/users` ดูสมาชิกทั้งหมด
- `GET /api/admin/stats` ดูสถิติหลังบ้าน

## สถานะข้อมูลตอนรวม

- มีบัญชีแอดมินอยู่แล้ว
- มีบัญชีผู้ใช้ตัวอย่างอยู่แล้ว
- มีประวัติเติมเงินที่อนุมัติแล้ว 2 รายการ
- ยังไม่มีสินค้าใน `products.json`
- ยังไม่มีประวัติซื้อใน `purchases.json`
- มีไฟล์สลิปตัวอย่างใน `uploads/slips/`

## งานถัดไปที่แนะนำ

เริ่มจากเพิ่มสินค้าในหน้าแอดมินก่อน เพราะตอนนี้ระบบซื้อพร้อมแล้วแต่ยังไม่มีสินค้าขาย จากนั้นค่อยปรับหน้าตา/ข้อความ และค่อยทำเรื่องระบบเงินจริง เช่น ตรวจสลิปอัตโนมัติหรือฐานข้อมูลจริง

## เตรียมขึ้นออนไลน์

- `server.js` รองรับ `PORT`, `DATA_DIR`, และ `UPLOADS_DIR` แล้ว
- มี `render.yaml` กับ `Procfile` สำหรับ deploy แบบตรง ๆ
- ถ้าจะใช้งานจริง แนะนำใช้พื้นที่เก็บถาวรสำหรับ `data/` และ `uploads/`
