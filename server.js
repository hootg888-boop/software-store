const express = require('express');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

// ============================================================
// Configuration
// ============================================================
const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'change-this-secret-before-production';
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'change-me-now';
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'data');
const UPLOADS_DIR = process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : path.join(__dirname, 'uploads');
const SLIPS_DIR = path.join(UPLOADS_DIR, 'slips');
const PROGRAMS_DIR = path.join(UPLOADS_DIR, 'programs');

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(__dirname));
app.use('/uploads', express.static(UPLOADS_DIR));

app.get('/css/:filename', (req, res, next) => {
    const fallbackPath = path.join(__dirname, req.params.filename);
    if (fs.existsSync(fallbackPath)) {
        return res.sendFile(fallbackPath);
    }
    next();
});

app.get('/js/:filename', (req, res, next) => {
    const fallbackPath = path.join(__dirname, req.params.filename);
    if (fs.existsSync(fallbackPath)) {
        return res.sendFile(fallbackPath);
    }
    next();
});

// ============================================================
// Data Helper Functions
// ============================================================
function readData(filename) {
    try {
        const filePath = path.join(DATA_DIR, filename);
        if (!fs.existsSync(filePath)) {
            return [];
        }
        const raw = fs.readFileSync(filePath, 'utf-8');
        return JSON.parse(raw);
    } catch (err) {
        console.error(`Error reading ${filename}:`, err.message);
        return [];
    }
}

function writeData(filename, data) {
    try {
        const filePath = path.join(DATA_DIR, filename);
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
        console.error(`Error writing ${filename}:`, err.message);
    }
}

// ============================================================
// Multer Storage Configs
// ============================================================
const slipStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, SLIPS_DIR);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `slip_${Date.now()}${ext}`);
    }
});
const slipUpload = multer({ storage: slipStorage });

const programStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, PROGRAMS_DIR);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `program_${Date.now()}${ext}`);
    }
});
const programUpload = multer({ storage: programStorage });

// ============================================================
// Auth Middleware
// ============================================================
function auth(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' });
        }
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Token ไม่ถูกต้องหรือหมดอายุ' });
    }
}

function adminAuth(req, res, next) {
    auth(req, res, () => {
        if (req.user && req.user.role === 'admin') {
            next();
        } else {
            return res.status(403).json({ error: 'ไม่มีสิทธิ์เข้าถึง (ต้องเป็น Admin)' });
        }
    });
}

// ============================================================
// Initialization
// ============================================================
async function initialize() {
    // Create directories
    const dirs = [
        DATA_DIR,
        SLIPS_DIR,
        PROGRAMS_DIR,
        path.join(__dirname, 'public')
    ];
    for (const dir of dirs) {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
            console.log(`📁 Created directory: ${dir}`);
        }
    }

    // Initialize empty JSON files if they don't exist
    const dataFiles = ['users.json', 'products.json', 'topups.json', 'purchases.json'];
    for (const file of dataFiles) {
        const filePath = path.join(DATA_DIR, file);
        if (!fs.existsSync(filePath)) {
            fs.writeFileSync(filePath, '[]', 'utf-8');
            console.log(`📄 Created data file: ${file}`);
        }
    }

    // Create admin account if not exists
    const users = readData('users.json');
    const adminExists = users.find(u => u.username === ADMIN_USERNAME);
    if (!adminExists) {
        const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 10);
        const adminUser = {
            id: uuidv4(),
            username: ADMIN_USERNAME,
            password: hashedPassword,
            displayName: 'Admin',
            balance: 0,
            role: 'admin',
            createdAt: new Date().toISOString()
        };
        users.push(adminUser);
        writeData('users.json', users);
        console.log(`👤 Admin account created: ${ADMIN_USERNAME}`);
    } else {
        console.log('👤 Admin account already exists');
    }
}

// ============================================================
// API Routes
// ============================================================

// ------ 1. POST /api/register ------
app.post('/api/register', async (req, res) => {
    try {
        const { username, password, displayName } = req.body;

        // Validation
        if (!username || !username.trim()) {
            return res.status(400).json({ error: 'กรุณากรอกชื่อผู้ใช้' });
        }
        if (!password || password.length < 4) {
            return res.status(400).json({ error: 'รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร' });
        }
        if (!displayName || !displayName.trim()) {
            return res.status(400).json({ error: 'กรุณากรอกชื่อที่แสดง' });
        }

        const users = readData('users.json');

        // Check duplicate username
        if (users.find(u => u.username === username.trim())) {
            return res.status(400).json({ error: 'ชื่อผู้ใช้นี้ถูกใช้แล้ว' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = {
            id: uuidv4(),
            username: username.trim(),
            password: hashedPassword,
            displayName: displayName.trim(),
            balance: 0,
            role: 'user',
            createdAt: new Date().toISOString()
        };

        users.push(newUser);
        writeData('users.json', users);

        const token = jwt.sign(
            { id: newUser.id, username: newUser.username, role: newUser.role },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.status(201).json({
            token,
            user: {
                id: newUser.id,
                username: newUser.username,
                displayName: newUser.displayName,
                balance: newUser.balance,
                role: newUser.role
            }
        });
    } catch (err) {
        console.error('Register error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาดในการสมัครสมาชิก' });
    }
});

// ------ 2. POST /api/login ------
app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' });
        }

        const users = readData('users.json');
        const user = users.find(u => u.username === username);

        if (!user) {
            return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username, role: user.role },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            token,
            user: {
                id: user.id,
                username: user.username,
                displayName: user.displayName,
                balance: user.balance,
                role: user.role
            }
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ' });
    }
});

// ------ 3. POST /api/google-login ------
app.post('/api/google-login', async (req, res) => {
    try {
        const { credential } = req.body;

        if (!credential) {
            return res.status(400).json({ error: 'ไม่พบข้อมูล Google credential' });
        }

        // Decode Google JWT payload (base64 decode the middle part)
        const parts = credential.split('.');
        if (parts.length !== 3) {
            return res.status(400).json({ error: 'Google credential ไม่ถูกต้อง' });
        }

        const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf-8'));
        const { sub: googleId, email, name, picture } = payload;

        if (!googleId || !email) {
            return res.status(400).json({ error: 'ข้อมูล Google ไม่ครบถ้วน' });
        }

        const users = readData('users.json');

        // Find existing user by googleId
        let user = users.find(u => u.googleId === googleId);

        if (!user) {
            // Create new user
            user = {
                id: uuidv4(),
                username: email,
                googleId: googleId,
                displayName: name || email,
                avatar: picture || null,
                balance: 0,
                role: 'user',
                createdAt: new Date().toISOString()
            };
            users.push(user);
            writeData('users.json', users);
        }

        const token = jwt.sign(
            { id: user.id, username: user.username, role: user.role },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            token,
            user: {
                id: user.id,
                username: user.username,
                displayName: user.displayName,
                balance: user.balance,
                role: user.role,
                avatar: user.avatar || null
            }
        });
    } catch (err) {
        console.error('Google login error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบด้วย Google' });
    }
});

// ------ 4. GET /api/me ------
app.get('/api/me', auth, (req, res) => {
    try {
        const users = readData('users.json');
        const user = users.find(u => u.id === req.user.id);

        if (!user) {
            return res.status(404).json({ error: 'ไม่พบผู้ใช้' });
        }

        const userData = {
            id: user.id,
            username: user.username,
            displayName: user.displayName,
            balance: user.balance,
            role: user.role
        };

        if (user.avatar) {
            userData.avatar = user.avatar;
        }

        res.json({ user: userData });
    } catch (err) {
        console.error('Get me error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});

// ------ 5. POST /api/topup ------
app.post('/api/topup', auth, slipUpload.single('slip'), (req, res) => {
    try {
        const amount = parseFloat(req.body.amount);

        if (!amount || amount <= 0) {
            return res.status(400).json({ error: 'จำนวนเงินต้องมากกว่า 0' });
        }

        if (!req.file) {
            return res.status(400).json({ error: 'กรุณาอัปโหลดสลิปการโอนเงิน' });
        }

        const topups = readData('topups.json');
        const topup = {
            id: uuidv4(),
            userId: req.user.id,
            amount: amount,
            slipFileName: req.file.filename,
            status: 'pending',
            createdAt: new Date().toISOString()
        };

        topups.push(topup);
        writeData('topups.json', topups);

        res.status(201).json({
            topup,
            message: 'ส่งสลิปเติมเงินเรียบร้อยแล้ว รอผู้ดูแลระบบตรวจสอบ...'
        });
    } catch (err) {
        console.error('Topup error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาดในการเติมเงิน' });
    }
});

// ------ 6. GET /api/topup/history ------
app.get('/api/topup/history', auth, (req, res) => {
    try {
        const topups = readData('topups.json');
        const userTopups = topups
            .filter(t => t.userId === req.user.id)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        res.json({ topups: userTopups });
    } catch (err) {
        console.error('Topup history error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});

// ------ 7. GET /api/topup/status/:id ------
app.get('/api/topup/status/:id', auth, (req, res) => {
    try {
        const topups = readData('topups.json');
        const topup = topups.find(t => t.id === req.params.id);

        if (!topup) {
            return res.status(404).json({ error: 'ไม่พบรายการเติมเงิน' });
        }

        if (topup.userId !== req.user.id) {
            return res.status(403).json({ error: 'ไม่มีสิทธิ์ดูรายการนี้' });
        }

        res.json({ topup });
    } catch (err) {
        console.error('Topup status error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});

// ------ 8. GET /api/products ------
app.get('/api/products', (req, res) => {
    try {
        const products = readData('products.json');
        res.json({ products });
    } catch (err) {
        console.error('Get products error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});

// ------ 9. POST /api/admin/products ------
app.post('/api/admin/products', adminAuth, programUpload.single('file'), (req, res) => {
    try {
        const { name, description, price, category } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({ error: 'กรุณากรอกชื่อสินค้า' });
        }
        if (!price || isNaN(parseFloat(price))) {
            return res.status(400).json({ error: 'กรุณากรอกราคาที่ถูกต้อง' });
        }
        if (!req.file) {
            return res.status(400).json({ error: 'กรุณาอัปโหลดไฟล์โปรแกรม' });
        }

        const products = readData('products.json');
        const product = {
            id: uuidv4(),
            name: name.trim(),
            description: (description || '').trim(),
            price: parseFloat(price),
            category: category || 'general',
            fileName: req.file.filename,
            originalFileName: req.file.originalname,
            fileSize: req.file.size,
            createdAt: new Date().toISOString()
        };

        products.push(product);
        writeData('products.json', products);

        res.status(201).json({ product });
    } catch (err) {
        console.error('Create product error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาดในการเพิ่มสินค้า' });
    }
});

// ------ 10. PUT /api/admin/products/:id ------
app.put('/api/admin/products/:id', adminAuth, (req, res) => {
    try {
        const { name, description, price, category } = req.body;
        const products = readData('products.json');
        const product = products.find(p => p.id === req.params.id);

        if (!product) {
            return res.status(404).json({ error: 'ไม่พบสินค้า' });
        }

        if (name !== undefined) product.name = name.trim();
        if (description !== undefined) product.description = description.trim();
        if (price !== undefined) product.price = parseFloat(price);
        if (category !== undefined) product.category = category;

        writeData('products.json', products);

        res.json({ product });
    } catch (err) {
        console.error('Update product error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาดในการแก้ไขสินค้า' });
    }
});

// ------ 11. DELETE /api/admin/products/:id ------
app.delete('/api/admin/products/:id', adminAuth, (req, res) => {
    try {
        const products = readData('products.json');
        const productIndex = products.findIndex(p => p.id === req.params.id);

        if (productIndex === -1) {
            return res.status(404).json({ error: 'ไม่พบสินค้า' });
        }

        const product = products[productIndex];

        // Try to delete the file
        if (product.fileName) {
            const filePath = path.join(PROGRAMS_DIR, product.fileName);
            try {
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            } catch (fileErr) {
                console.error('Error deleting file:', fileErr.message);
            }
        }

        products.splice(productIndex, 1);
        writeData('products.json', products);

        res.json({ message: 'ลบสินค้าเรียบร้อย' });
    } catch (err) {
        console.error('Delete product error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาดในการลบสินค้า' });
    }
});

// ------ 12. POST /api/purchase/:productId ------
app.post('/api/purchase/:productId', auth, (req, res) => {
    try {
        const products = readData('products.json');
        const product = products.find(p => p.id === req.params.productId);

        if (!product) {
            return res.status(404).json({ error: 'ไม่พบสินค้า' });
        }

        // Get fresh user data from users.json (NOT from JWT cache)
        const users = readData('users.json');
        const user = users.find(u => u.id === req.user.id);

        if (!user) {
            return res.status(404).json({ error: 'ไม่พบผู้ใช้' });
        }

        if (user.balance < product.price) {
            return res.status(400).json({
                error: 'ยอดเงินไม่เพียงพอ',
                balance: user.balance,
                price: product.price
            });
        }

        // Deduct balance
        user.balance -= product.price;

        // Create purchase record
        const purchases = readData('purchases.json');
        const purchase = {
            id: uuidv4(),
            userId: user.id,
            productId: product.id,
            productName: product.name,
            productDescription: product.description,
            price: product.price,
            fileName: product.fileName,
            originalFileName: product.originalFileName,
            createdAt: new Date().toISOString()
        };

        purchases.push(purchase);

        // Save both
        writeData('users.json', users);
        writeData('purchases.json', purchases);

        res.status(201).json({
            purchase,
            newBalance: user.balance
        });
    } catch (err) {
        console.error('Purchase error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาดในการซื้อสินค้า' });
    }
});

// ------ 13. GET /api/purchases ------
app.get('/api/purchases', auth, (req, res) => {
    try {
        const purchases = readData('purchases.json');
        const userPurchases = purchases
            .filter(p => p.userId === req.user.id)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        res.json({ purchases: userPurchases });
    } catch (err) {
        console.error('Get purchases error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});

// ------ 14. GET /api/download/:purchaseId ------
app.get('/api/download/:purchaseId', auth, (req, res) => {
    try {
        const purchases = readData('purchases.json');
        const purchase = purchases.find(p => p.id === req.params.purchaseId);

        if (!purchase) {
            return res.status(404).json({ error: 'ไม่พบรายการซื้อ' });
        }

        // Verify ownership or admin
        if (purchase.userId !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ error: 'ไม่มีสิทธิ์ดาวน์โหลด' });
        }

        const filePath = path.join(PROGRAMS_DIR, purchase.fileName);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'ไม่พบไฟล์' });
        }

        res.download(filePath, purchase.originalFileName || purchase.fileName);
    } catch (err) {
        console.error('Download error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาดในการดาวน์โหลด' });
    }
});

// ------ 15. GET /api/admin/topups ------
app.get('/api/admin/topups', adminAuth, (req, res) => {
    try {
        const topups = readData('topups.json');
        const users = readData('users.json');

        const topupsWithUsername = topups
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .map(t => {
                const user = users.find(u => u.id === t.userId);
                return {
                    ...t,
                    username: user ? user.username : 'Unknown'
                };
            });

        res.json({ topups: topupsWithUsername });
    } catch (err) {
        console.error('Admin get topups error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});

// ------ 16. POST /api/admin/topup/approve/:id ------
app.post('/api/admin/topup/approve/:id', adminAuth, (req, res) => {
    try {
        const topups = readData('topups.json');
        const topup = topups.find(t => t.id === req.params.id);

        if (!topup) {
            return res.status(404).json({ error: 'ไม่พบรายการเติมเงิน' });
        }

        topup.status = 'approved';
        topup.approvedAt = new Date().toISOString();

        // Add balance to user
        const users = readData('users.json');
        const user = users.find(u => u.id === topup.userId);

        if (user) {
            user.balance = (user.balance || 0) + topup.amount;
            writeData('users.json', users);
        }

        writeData('topups.json', topups);

        res.json({ topup });
    } catch (err) {
        console.error('Approve topup error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});

// ------ 17. POST /api/admin/topup/reject/:id ------
app.post('/api/admin/topup/reject/:id', adminAuth, (req, res) => {
    try {
        const topups = readData('topups.json');
        const topup = topups.find(t => t.id === req.params.id);

        if (!topup) {
            return res.status(404).json({ error: 'ไม่พบรายการเติมเงิน' });
        }

        topup.status = 'rejected';
        writeData('topups.json', topups);

        res.json({ topup });
    } catch (err) {
        console.error('Reject topup error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});

// ------ 18. GET /api/admin/users ------
app.get('/api/admin/users', adminAuth, (req, res) => {
    try {
        const users = readData('users.json');
        // Return users without password field
        const safeUsers = users.map(({ password, ...rest }) => rest);

        res.json({ users: safeUsers });
    } catch (err) {
        console.error('Admin get users error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});

// ------ 19. GET /api/admin/stats ------
app.get('/api/admin/stats', adminAuth, (req, res) => {
    try {
        const users = readData('users.json');
        const products = readData('products.json');
        const purchases = readData('purchases.json');
        const topups = readData('topups.json');

        const totalUsers = users.length;
        const totalProducts = products.length;
        const totalRevenue = purchases.reduce((sum, p) => sum + (p.price || 0), 0);
        const totalTopups = topups
            .filter(t => t.status === 'approved' || t.status === 'auto_approved')
            .reduce((sum, t) => sum + (t.amount || 0), 0);

        res.json({
            totalUsers,
            totalProducts,
            totalRevenue,
            totalTopups
        });
    } catch (err) {
        console.error('Admin stats error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});

// ============================================================
// SPA Fallback Route
// ============================================================
app.get('*', (req, res) => {
    // Only serve index.html for non-API routes
    if (!req.path.startsWith('/api/')) {
        const indexPath = path.join(__dirname, 'public', 'index.html');
        const rootIndexPath = path.join(__dirname, 'index.html');
        if (fs.existsSync(indexPath)) {
            res.sendFile(indexPath);
        } else if (fs.existsSync(rootIndexPath)) {
            res.sendFile(rootIndexPath);
        } else {
            res.status(404).send('index.html not found. Please create public/index.html');
        }
    } else {
        res.status(404).json({ error: 'API route not found' });
    }
});

// ============================================================
// Start Server
// ============================================================
initialize().then(() => {
    app.listen(PORT, () => {
        console.log(`🚀 Software Store server running at http://localhost:${PORT}`);
    });
}).catch(err => {
    console.error('Failed to initialize:', err);
    process.exit(1);
});
