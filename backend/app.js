const express = require('express');
const app = express();
const router = express.Router();
const cors = require('cors');
app.use(cors());
const dotenv = require('dotenv');
const path = require('path');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('./config/database');
const mysql = require('mysql2');
const multer = require('multer');
const fs = require('fs');


// ============ 统一的 JWT 配置 ============
const JWT_SECRET = 'campus-cat-system-secret-key-2024-for-team-member-dashboard';
console.log('JWT_SECRET 配置:', JWT_SECRET);

// 强制覆盖环境变量，确保所有地方使用同一个密钥
process.env.JWT_SECRET = JWT_SECRET;

dotenv.config(); // 这行要在上面之后

// ==================== 文件上传配置 ====================

// 确保上传目录存在
const avatarsDir = path.join(__dirname, 'uploads', 'avatars');
if (!fs.existsSync(avatarsDir)) {
    fs.mkdirSync(avatarsDir, { recursive: true });
    console.log(`✅ 创建头像目录: ${avatarsDir}`);
}

// 配置Multer存储
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, 'cat-' + uniqueSuffix + ext);
    }
});

// 文件过滤器
const fileFilter = (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
        cb(null, true);
    } else {
        cb(new Error('只支持图片文件！'), false);
    }
};

// 创建上传中间件
const upload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => {
            cb(null, avatarsDir);
        },
        filename: (req, file, cb) => {
            const userId = req.user ? req.user.id : 'unknown';
            const timestamp = Date.now();
            const randomStr = Math.random().toString(36).substring(2, 8);
            const ext = path.extname(file.originalname) || '.jpg';
            const filename = `avatar_${userId}_${timestamp}_${randomStr}${ext}`;
            cb(null, filename);
        }
    }),
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB
    }
});
// 静态文件服务
app.use(express.static(path.join(__dirname, 'public')));

// ========== 第一步：先添加文件上传相关路由（在 express.json() 之前） ==========


// 添加调试中间件，查看请求信息
app.use('/api/cats/upload-photo', (req, res, next) => {
    console.log('📥 上传请求到达:', {
        method: req.method,
        contentType: req.headers['content-type'],
        contentLength: req.headers['content-length'],
        url: req.url
    });
    next();
});

// 猫咪照片上传（手动验证token，因为还没有经过 authenticateToken 中间件）
app.post('/api/cats/upload-photo', upload.array('photos', 10), async (req, res) => {
    console.log('📸 照片上传请求到达');

    try {
        // 手动验证token（因为还没有经过 authenticateToken 中间件）
        const token = req.headers.authorization?.replace('Bearer ', '');
        if (!token) {
            return res.status(401).json({
                code: 401,
                message: '请先登录'
            });
        }

        let userId;
        try {
            const decoded = jwt.verify(token, JWT_SECRET);
            userId = decoded.userId;
        } catch (jwtError) {
            console.error('Token验证失败:', jwtError);
            return res.status(401).json({
                code: 401,
                message: 'token无效或已过期'
            });
        }

        const { cat_id, description } = req.body;
        const files = req.files;

        console.log('📥 接收到的数据:', {
            userId,
            cat_id,
            description: description ? '有描述' : '无描述',
            files_count: files ? files.length : 0,
            file_names: files ? files.map(f => f.originalname) : []
        });

        // 验证参数
        if (!files || files.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '请选择照片'
            });
        }

        if (!cat_id) {
            // 删除已上传的文件
            if (files) {
                files.forEach(file => {
                    try {
                        fs.unlinkSync(file.path);
                    } catch (e) {
                        console.error('删除文件失败:', e);
                    }
                });
            }
            return res.status(400).json({
                code: 400,
                message: '需要猫咪ID'
            });
        }

        // 验证猫咪存在
        const [cats] = await pool.execute(
            'SELECT id, name, photos FROM cats WHERE id = ? AND is_active = TRUE',
            [cat_id]
        );

        if (cats.length === 0) {
            // 删除已上传的文件
            files.forEach(file => {
                try {
                    fs.unlinkSync(file.path);
                } catch (e) {
                    console.error('删除文件失败:', e);
                }
            });
            return res.status(404).json({
                code: 404,
                message: '猫咪不存在'
            });
        }

        const cat = cats[0];

        // 获取现有照片
        let currentPhotos = [];
        if (cat.photos) {
            try {
                currentPhotos = JSON.parse(cat.photos);
            } catch (e) {
                console.warn('现有照片数据解析失败:', e);
                currentPhotos = [];
            }
        }

        // 构建新照片数组
        const newPhotos = files.map(file => {
            // 使用相对路径
            return `/uploads/cats/${file.filename}`;
        });

        // 合并照片
        const allPhotos = [...currentPhotos, ...newPhotos];

        // 更新数据库
        await pool.execute(
            'UPDATE cats SET photos = ?, updated_at = NOW(), updated_by = ? WHERE id = ?',
            [JSON.stringify(allPhotos), userId, cat_id]
        );

        // 记录到系统日志
        await pool.execute(
            `INSERT INTO system_logs (user_id, action_type, description, ip_address) 
             VALUES (?, ?, ?, ?)`,
            [
                userId,
                'cat',
                `为猫咪 "${cat.name}" 上传了 ${files.length} 张照片`,
                req.ip
            ]
        );

        console.log(`✅ 成功为猫咪 ${cat_id} 上传 ${files.length} 张照片`);

        res.json({
            code: 200,
            message: `成功上传 ${files.length} 张照片`,
            data: {
                cat_id: parseInt(cat_id),
                photos: newPhotos,
                total_photos: allPhotos.length,
                cat_name: cat.name
            }
        });

    } catch (error) {
        console.error('❌ 照片上传处理失败:', error);
        console.error('错误堆栈:', error.stack);

        // 如果发生错误，删除已上传的文件
        if (req.files && Array.isArray(req.files)) {
            req.files.forEach(file => {
                try {
                    if (fs.existsSync(file.path)) {
                        fs.unlinkSync(file.path);
                    }
                } catch (e) {
                    console.error('删除临时文件失败:', e);
                }
            });
        }

        res.status(500).json({
            code: 500,
            message: '照片上传失败: ' + error.message,
            error: error.message
        });
    }
});

// 绕过body-parser的端点
app.post('/api/bypass-upload', (req, res) => {
    console.log('🎯 绕过body-parser的端点被调用');

    // 手动处理multipart/form-data
    const busboy = require('busboy');
    const bb = busboy({ headers: req.headers });
    let fileCount = 0;

    bb.on('file', (name, file, info) => {
        console.log(`📁 收到文件: ${name} = ${info.filename}`);
        fileCount++;
        file.resume(); // 消费文件流
    });

    bb.on('field', (name, val, info) => {
        console.log(`📝 字段: ${name} = ${val}`);
    });

    bb.on('close', () => {
        console.log(`✅ 处理完成，共${fileCount}个文件`);
        res.json({
            code: 200,
            message: '绕过上传成功',
            fileCount: fileCount
        });
    });

    req.pipe(bb);
});

// 安全上传测试端点
app.post('/api/safe-upload', upload.array('photos', 10), (req, res) => {
    try {
        console.log('✅ safe-upload端点被调用');
        console.log('文件数量:', req.files ? req.files.length : 0);
        console.log('表单字段:', req.body);

        res.json({
            code: 200,
            message: '安全上传成功',
            files: req.files ? req.files.map(f => ({
                name: f.originalname,
                size: f.size,
                filename: f.filename
            })) : [],
            body: req.body
        });

    } catch (error) {
        console.error('❌ safe-upload错误:', error);
        res.status(500).json({
            code: 500,
            message: error.message
        });
    }
});

// ========== 第二步：添加JSON解析中间件 ==========
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// 日志中间件
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

// ========== 第三步：添加认证中间件 ==========
// 中间件：验证JWT token
const authenticateToken = (req, res, next) => {
    console.log('=== 开始认证检查 ===');

    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    console.log('🔍 token存在:', !!token);

    if (!token) {
        console.log('❌ 未提供token');
        return res.status(401).json({ code: 401, message: '未提供访问令牌' });
    }

    jwt.verify(token, process.env.JWT_SECRET || 'default_secret', (err, decoded) => {
        if (err) {
            console.error('❌ JWT验证失败:', err.message);
            return res.status(403).json({ code: 403, message: '令牌无效' });
        }

        console.log('✅ JWT验证成功');
        console.log('🔍 解码后的JWT:', decoded);

        // 设置用户ID（支持多种可能的字段名）
        req.userId = decoded.userId || decoded.id || decoded.sub || decoded.user_id;

        // 设置完整的用户信息
        req.user = {
            id: req.userId,
            userId: req.userId, // 为了兼容性
            username: decoded.username,
            role: decoded.role,
            real_name: decoded.real_name,
            email: decoded.email,
            ...decoded // 包含所有JWT字段
        };

        console.log('🔍 设置的 req.userId:', req.userId);
        console.log('🔍 设置的 req.user:', req.user);

        next();
    });
};
// 中间件：检查管理员权限
const requireAdmin = (req, res, next) => {
    try {
        const pool = require('./config/database');

        pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [req.userId]
        ).then(([users]) => {
            if (users.length === 0 || users[0].role !== 'admin') {
                return res.status(403).json({
                    code: 403,
                    message: '需要管理员权限'
                });
            }
            next();
        }).catch(error => {
            console.error('权限检查错误:', error);
            res.status(500).json({
                code: 500,
                message: '权限检查失败'
            });
        });
    } catch (error) {
        res.status(500).json({
            code: 500,
            message: '权限检查失败'
        });
    }
};

// 中间件：检查队长权限（带详细调试）
const requireTeamLeader = (req, res, next) => {
    console.log('=== 队长权限检查开始 ===');
    console.log('📌 当前时间:', new Date().toISOString());
    console.log('📌 请求路径:', req.path);
    console.log('📌 请求方法:', req.method);
    console.log('📌 req.userId:', req.userId);
    console.log('📌 req.user:', req.user);
    console.log('📌 req.user 类型:', typeof req.user);

    if (req.user) {
        console.log('📌 req.user 属性:', Object.keys(req.user));
        console.log('📌 req.user.role:', req.user.role);
        console.log('📌 req.user.role 类型:', typeof req.user.role);
        console.log('📌 req.user.id:', req.user.id);
    }

    try {
        // 首先尝试从JWT获取角色
        let userRole = null;
        let userId = req.userId;

        if (req.user && req.user.role) {
            userRole = req.user.role;
            console.log('🔍 从JWT获取角色:', userRole);

            // 检查角色值的确切内容
            console.log('🔍 角色值长度:', userRole.length);
            console.log('🔍 角色字符代码:', [...userRole].map(c => c.charCodeAt(0)));
        }

        // 如果JWT中没有角色，或者我们需要从数据库验证
        if (!userRole || process.env.FORCE_DB_CHECK === 'true') {
            if (!userId) {
                console.error('❌ 无法获取用户ID');
                return res.status(401).json({
                    code: 401,
                    message: '用户未认证'
                });
            }

            const pool = require('./config/database');

            console.log('🔍 查询数据库，用户ID:', userId);
            pool.execute(
                'SELECT id, role, username FROM users WHERE id = ?',
                [userId]
            ).then(([users]) => {
                console.log('🔍 数据库查询结果:', users);
                console.log('🔍 结果数量:', users.length);

                if (users.length === 0) {
                    console.log('❌ 用户不存在于数据库');
                    return res.status(403).json({
                        code: 403,
                        message: '需要队长以上权限'
                    });
                }

                const dbUserRole = users[0].role;
                console.log('🎭 从数据库获取角色:', dbUserRole);
                console.log('🎭 数据库角色类型:', typeof dbUserRole);

                // 允许 admin 和 team_leader
                const allowedRoles = ['admin', 'team_leader'];
                console.log('✅ 允许的角色列表:', allowedRoles);

                // 严格比较
                const hasPermission = allowedRoles.includes(dbUserRole);
                console.log('🔍 权限检查结果:', hasPermission);

                if (!hasPermission) {
                    console.log('❌ 权限不足');
                    console.log('❌ 数据库角色:', dbUserRole);
                    console.log('❌ 允许的角色:', allowedRoles);
                    return res.status(403).json({
                        code: 403,
                        message: '需要队长以上权限'
                    });
                }

                console.log('✅ 数据库权限验证通过，角色:', dbUserRole);
                next();
            }).catch(error => {
                console.error('❌ 数据库查询错误:', error);
                console.error('❌ 错误堆栈:', error.stack);

                // 开发环境：如果数据库查询失败，尝试使用JWT角色
                if (process.env.NODE_ENV === 'development' && userRole) {
                    console.log('⚠️  开发环境：使用JWT角色进行权限检查');
                    const allowedRoles = ['admin', 'team_leader'];

                    if (allowedRoles.includes(userRole)) {
                        console.log('✅ JWT权限验证通过（开发环境）');
                        next();
                    } else {
                        console.log('❌ JWT权限不足');
                        return res.status(403).json({
                            code: 403,
                            message: '需要队长以上权限'
                        });
                    }
                } else {
                    res.status(500).json({
                        code: 500,
                        message: '权限检查失败'
                    });
                }
            });
        } else {
            // 使用JWT中的角色
            const allowedRoles = ['admin', 'team_leader'];
            console.log('✅ 允许的角色列表（JWT）:', allowedRoles);

            const hasPermission = allowedRoles.includes(userRole);
            console.log('🔍 JWT权限检查结果:', hasPermission);

            if (!hasPermission) {
                console.log('❌ JWT权限不足');
                console.log('❌ JWT角色:', userRole);
                console.log('❌ 允许的角色:', allowedRoles);
                return res.status(403).json({
                    code: 403,
                    message: '需要队长以上权限'
                });
            }

            console.log('✅ JWT权限验证通过，角色:', userRole);
            next();
        }
    } catch (error) {
        console.error('❌ 权限检查异常:');
        console.error('错误信息:', error.message);
        console.error('错误堆栈:', error.stack);

        res.status(500).json({
            code: 500,
            message: '权限检查失败'
        });
    }
};
// 队员权限验证中间件
const verifyMember = (req, res, next) => {
    try {
        // 从请求头获取token
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            console.log('Token验证失败: 无有效Authorization头');
            return res.status(401).json({ code: 401, message: '未授权访问' });
        }

        const token = authHeader.split(' ')[1];

        if (!token) {
            console.log('Token验证失败: 无Token');
            return res.status(401).json({ code: 401, message: '未授权访问' });
        }

        console.log('验证Token:', token.substring(0, 20) + '...');

        // 验证JWT Token
        const decoded = jwt.verify(token, JWT_SECRET);

        console.log('Token解码成功，解码内容:', decoded);

        // 兼容不同的token格式：可能有 id、userId 或 user_id
        const userId = decoded.id || decoded.userId || decoded.user_id;
        const role = decoded.role;
        const username = decoded.username || '未知用户';

        if (!userId) {
            console.log('Token中缺少用户ID:', decoded);
            return res.status(401).json({
                code: 401,
                message: 'Token格式错误',
                error: '缺少用户ID'
            });
        }

        console.log('提取的用户信息:', { userId, role, username });

        // 检查用户角色
        const allowedRoles = ['team_member', 'team_leader', 'admin'];
        if (!allowedRoles.includes(role)) {
            console.log('角色验证失败: 当前角色', role, '允许的角色:', allowedRoles);
            return res.status(403).json({ code: 403, message: '权限不足' });
        }

        // 将用户信息附加到请求对象
        req.user = {
            id: userId,
            userId: userId,
            role: role,
            username: username,
            real_name: decoded.real_name
        };
        console.log('队员权限验证通过:', req.user.username, 'ID:', req.user.id);
        next();

    } catch (error) {
        console.error('队员权限验证失败详细错误:', error.name, error.message);

        if (error.name === 'JsonWebTokenError') {
            console.log('JWT错误类型:', error.message);
            if (error.message === 'invalid signature') {
                console.log('签名不匹配，检查JWT_SECRET');
            }
            return res.status(401).json({
                code: 401,
                message: 'Token无效',
                error: error.message
            });
        } else if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                code: 401,
                message: 'Token已过期'
            });
        } else {
            return res.status(401).json({
                code: 401,
                message: '未授权访问'
            });
        }
    }
};

// 验证管理员或队长权限
const requireAdminOrLeader = (req, res, next) => {
    try {
        const pool = require('./config/database');

        pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [req.userId]
        ).then(([users]) => {
            if (users.length === 0) {
                return res.status(403).json({
                    code: 403,
                    message: '用户不存在'
                });
            }

            const user = users[0];
            const allowedRoles = ['admin', 'team_leader'];

            if (!allowedRoles.includes(user.role)) {
                return res.status(403).json({
                    code: 403,
                    message: '需要管理员或队长权限'
                });
            }

            req.userRole = user.role; // 将用户角色附加到请求对象
            next();
        }).catch(error => {
            console.error('权限检查错误:', error);
            res.status(500).json({
                code: 500,
                message: '权限检查失败'
            });
        });
    } catch (error) {
        res.status(500).json({
            code: 500,
            message: '权限检查失败'
        });
    }
};

// ========== 第四步：添加测试路由 ==========
app.get('/api/status', (req, res) => {
    res.json({
        code: 200,
        message: '校园流浪猫管理系统后端 API',
        timestamp: new Date().toISOString(),
        endpoints: {
            auth: '/api/auth',
            cats: '/api/cats',
            users: '/api/users',
            rescues: '/api/rescue-applications',
            adoptions: '/api/adoption-applications',
            tasks: '/api/tasks',
            posts: '/api/posts',
            notifications: '/api/notifications',
            feedbacks: '/api/adoption-feedbacks'
        }
    });
});

// ========== 第五步：添加认证路由 ==========
app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                code: 400,
                message: '请填写用户名和密码'
            });
        }

        const bcrypt = require('bcryptjs');
        const jwt = require('jsonwebtoken');
        const pool = require('./config/database');

        console.log(`用户 ${username} 尝试登录`);

        // 查找用户
        const [users] = await pool.execute(
            'SELECT * FROM users WHERE username = ?',
            [username]
        );

        if (users.length === 0) {
            console.log(`用户 ${username} 不存在`);
            return res.status(401).json({
                code: 401,
                message: '用户名或密码错误'
            });
        }

        const user = users[0];

        // 检查用户角色
        const allowedRoles = ['admin', 'team_leader', 'team_member'];
        if (!allowedRoles.includes(user.role)) {
            console.log(`用户 ${username} 角色 ${user.role} 不允许登录网页端`);
            return res.status(403).json({
                code: 403,
                message: '普通师生请使用小程序登录'
            });
        }

        // 验证密码
        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
            // 如果bcrypt比较失败，尝试直接比较（用于测试）
            if (password === '123456' && (user.password === '123456' || !user.password.includes('$2a$'))) {
                console.log('使用明文密码验证成功');
            } else {
                return res.status(401).json({
                    code: 401,
                    message: '用户名或密码错误'
                });
            }
        }

        // 生成token
        const token = jwt.sign(
            {
                userId: user.id,
                role: user.role,
                username: user.username,
                real_name: user.real_name
            },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        // 移除密码字段
        const { password: _, ...userWithoutPassword } = user;

        console.log(`用户 ${username} (${user.role}) 登录成功，Token已生成`);

        res.json({
            code: 200,
            message: '登录成功',
            data: {
                token,
                user: userWithoutPassword
            }
        });
    } catch (error) {
        console.error('登录错误:', error);
        res.status(500).json({
            code: 500,
            message: '登录失败，服务器错误'
        });
    }
});

app.get('/api/users/profile', authenticateToken, async (req, res) => {
    try {
        const pool = require('./config/database');

        const [users] = await pool.execute(
            `SELECT id, username, real_name, role, phone, email, avatar_url, 
              department, student_id, status, created_at, updated_at
       FROM users WHERE id = ? AND status = 'active'`,
            [req.userId]
        );

        if (users.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '用户不存在'
            });
        }

        res.json({
            code: 200,
            message: 'success',
            data: users[0]
        });
    } catch (error) {
        console.error('获取用户信息错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取用户信息失败'
        });
    }
});

// ========== 第六步：添加猫咪相关路由 ==========
app.get('/api/cats', async (req, res) => {
    try {
        const pool = require('./config/database');

        // 构建查询条件
        let query = `SELECT c.*, 
            u1.real_name as created_by_name,
            u2.real_name as updated_by_name
           FROM cats c
           LEFT JOIN users u1 ON c.created_by = u1.id
           LEFT JOIN users u2 ON c.updated_by = u2.id
           WHERE c.is_active = TRUE`;

        const params = [];

        // 支持分页
        const page = parseInt(req.query.page) || 1;
        const pageSize = parseInt(req.query.pageSize) || 20;
        const offset = (page - 1) * pageSize;

        // 支持筛选
        if (req.query.health_status) {
            query += ' AND c.health_status = ?';
            params.push(req.query.health_status);
        }

        if (req.query.adoption_status) {
            query += ' AND c.adoption_status = ?';
            params.push(req.query.adoption_status);
        }

        if (req.query.current_status) {
            query += ' AND c.current_status = ?';
            params.push(req.query.current_status);
        }

        query += ' ORDER BY c.updated_at DESC LIMIT ? OFFSET ?';
        params.push(pageSize, offset);

        const [cats] = await pool.execute(query, params);

        // 解析照片JSON
        cats.forEach(cat => {
            if (cat.photos) {
                try {
                    cat.photos = JSON.parse(cat.photos);
                } catch (e) {
                    cat.photos = [];
                }
            }
        });

        // 获取总数
        let countQuery = 'SELECT COUNT(*) as total FROM cats WHERE is_active = TRUE';
        const countParams = [];

        if (req.query.health_status) {
            countQuery += ' AND health_status = ?';
            countParams.push(req.query.health_status);
        }

        if (req.query.adoption_status) {
            countQuery += ' AND adoption_status = ?';
            countParams.push(req.query.adoption_status);
        }

        if (req.query.current_status) {
            countQuery += ' AND current_status = ?';
            countParams.push(req.query.current_status);
        }

        const [countResult] = await pool.execute(countQuery, countParams);

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: cats,
                total: countResult[0].total,
                page: page,
                pageSize: pageSize
            }
        });
    } catch (error) {
        console.error('获取猫咪列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取猫咪列表失败'
        });
    }
});

app.get('/api/cats/:id', async (req, res) => {
    try {
        const pool = require('./config/database');

        const [cats] = await pool.execute(
            `SELECT c.*, 
            u1.real_name as created_by_name,
            u2.real_name as updated_by_name
       FROM cats c
       LEFT JOIN users u1 ON c.created_by = u1.id
       LEFT JOIN users u2 ON c.updated_by = u2.id
       WHERE c.id = ? AND c.is_active = TRUE`,
            [req.params.id]
        );

        if (cats.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '猫咪不存在'
            });
        }

        const cat = cats[0];

        // 解析照片JSON
        if (cat.photos) {
            try {
                cat.photos = JSON.parse(cat.photos);
            } catch (e) {
                cat.photos = [];
            }
        }

        res.json({
            code: 200,
            message: 'success',
            data: cat
        });
    } catch (error) {
        console.error('获取猫咪详情错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取猫咪详情失败'
        });
    }
});

app.post('/api/cats', authenticateToken, async (req, res) => {
    try {
        const {
            name, gender, age, color, health_status, personality,
            sterilization_status, vaccination_status, location,
            current_status, adoption_status, rescue_status, description
        } = req.body;

        if (!name) {
            return res.status(400).json({
                code: 400,
                message: '猫咪名称不能为空'
            });
        }

        const pool = require('./config/database');

        const [result] = await pool.execute(
            `INSERT INTO cats (
                name, gender, age, color, health_status, personality,
                sterilization_status, vaccination_status, location,
                current_status, adoption_status, rescue_status, description,
                photos, avatar_url, created_by, updated_by, is_active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                name,
                gender || 'unknown',
                age || null,
                color || null,
                health_status || 'unknown',
                personality || null,
                sterilization_status || 'unknown',
                vaccination_status || 'unknown',
                location || null,
                current_status || 'in_campus',
                adoption_status || 'not_available',
                rescue_status || 'need_rescue',
                description || null,
                '[]', // 默认空照片数组
                null, // 默认无头像
                req.userId,
                req.userId,
                true
            ]
        );

        res.status(201).json({
            code: 200,
            message: '添加猫咪成功',
            data: {
                id: result.insertId
            }
        });
    } catch (error) {
        console.error('添加猫咪错误:', error);
        res.status(500).json({
            code: 500,
            message: '添加猫咪失败'
        });
    }
});

app.put('/api/cats/:id', authenticateToken, async (req, res) => {
    try {
        const {
            name, gender, age, color, health_status, personality,
            sterilization_status, vaccination_status, location,
            current_status, adoption_status, description
        } = req.body;

        const pool = require('./config/database');

        // 先检查猫咪是否存在
        const [existingCats] = await pool.execute(
            'SELECT id FROM cats WHERE id = ? AND is_active = TRUE',
            [req.params.id]
        );

        if (existingCats.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '猫咪不存在'
            });
        }

        // 构建更新语句
        const updateFields = [];
        const updateValues = [];

        if (name !== undefined) { updateFields.push('name = ?'); updateValues.push(name); }
        if (gender !== undefined) { updateFields.push('gender = ?'); updateValues.push(gender); }
        if (age !== undefined) { updateFields.push('age = ?'); updateValues.push(age); }
        if (color !== undefined) { updateFields.push('color = ?'); updateValues.push(color); }
        if (health_status !== undefined) { updateFields.push('health_status = ?'); updateValues.push(health_status); }
        if (personality !== undefined) { updateFields.push('personality = ?'); updateValues.push(personality); }
        if (sterilization_status !== undefined) { updateFields.push('sterilization_status = ?'); updateValues.push(sterilization_status); }
        if (vaccination_status !== undefined) { updateFields.push('vaccination_status = ?'); updateValues.push(vaccination_status); }
        if (location !== undefined) { updateFields.push('location = ?'); updateValues.push(location); }
        if (current_status !== undefined) { updateFields.push('current_status = ?'); updateValues.push(current_status); }
        if (adoption_status !== undefined) { updateFields.push('adoption_status = ?'); updateValues.push(adoption_status); }
        if (description !== undefined) { updateFields.push('description = ?'); updateValues.push(description); }

        // 总是更新updated_by和updated_at
        updateFields.push('updated_by = ?', 'updated_at = CURRENT_TIMESTAMP');
        updateValues.push(req.userId);

        if (updateFields.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '没有要更新的字段'
            });
        }

        updateValues.push(req.params.id);

        const [result] = await pool.execute(
            `UPDATE cats SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        res.json({
            code: 200,
            message: '更新猫咪信息成功',
            data: {
                affectedRows: result.affectedRows
            }
        });
    } catch (error) {
        console.error('更新猫咪错误:', error);
        res.status(500).json({
            code: 500,
            message: '更新猫咪信息失败'
        });
    }
});

app.delete('/api/cats/:id', authenticateToken, async (req, res) => {
    try {
        const pool = require('./config/database');

        // 软删除：将is_active设置为false
        const [result] = await pool.execute(
            'UPDATE cats SET is_active = FALSE WHERE id = ?',
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                code: 404,
                message: '猫咪不存在'
            });
        }

        res.json({
            code: 200,
            message: '删除猫咪成功'
        });
    } catch (error) {
        console.error('删除猫咪错误:', error);
        res.status(500).json({
            code: 500,
            message: '删除猫咪失败'
        });
    }
});

// 删除猫咪照片
app.post('/api/cats/:cat_id/delete-photo', authenticateToken, async (req, res) => {
    try {
        const { cat_id } = req.params;
        const { photo_url, photo_index } = req.body;

        console.log('🗑️ 删除猫咪照片请求:', {
            cat_id,
            photo_url,
            photo_index,
            user_id: req.userId
        });

        if (!photo_url && photo_index === undefined) {
            return res.status(400).json({
                code: 400,
                message: '需要提供照片URL或索引'
            });
        }

        const pool = require('./config/database');

        // 1. 获取当前用户信息
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [req.userId]
        );

        if (users.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '用户不存在'
            });
        }

        const currentUser = users[0];
        const userRole = currentUser.role;

        // 2. 获取猫咪信息和现有照片
        const [cats] = await pool.execute(
            'SELECT id, photos, created_by FROM cats WHERE id = ? AND is_active = TRUE',
            [cat_id]
        );

        if (cats.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '猫咪不存在'
            });
        }

        const cat = cats[0];
        console.log('✅ 猫咪存在，创建者:', cat.created_by, '当前用户角色:', userRole);

        // 3. 权限检查逻辑
        // - 管理员和队长可以删除任何照片
        // - 普通队员只能删除自己创建的照片
        if (userRole === 'team_member' && cat.created_by !== req.userId) {
            console.log('❌ 权限不足：普通队员只能删除自己创建的猫咪照片');
            return res.status(403).json({
                code: 403,
                message: '权限不足，只能删除自己创建的猫咪照片'
            });
        }

        // ... 其余的删除照片逻辑不变 ...
    } catch (error) {
        console.error('❌ 删除猫咪照片失败:', error);
        res.status(500).json({
            code: 500,
            message: '删除照片失败',
            error: error.message
        });
    }
});

// ========== 第七步：添加错误处理中间件 ==========
app.use((err, req, res, next) => {
    console.error('全局错误:', err);

    // Multer错误处理
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                code: 400,
                message: '文件太大，请上传小于10MB的图片'
            });
        }
        return res.status(400).json({
            code: 400,
            message: '文件上传错误: ' + err.message
        });
    }

    // 其他错误
    res.status(500).json({
        code: 500,
        message: '服务器内部错误',
        error: err.message
    });
});
app.use('/api', router);
// ==================== 用户管理API ====================

// 修改路由路径，与前端请求保持一致
app.post('/api/miniapp/upload', authenticateToken, upload.single('file'), async (req, res) => {
    console.log('🎯 头像上传接口被调用 - 路径: /api/miniapp/upload');

    try {
        if (!req.file) {
            return res.status(400).json({
                code: 400,
                message: '没有上传文件'
            });
        }

        const userId = req.user.id;
        const file = req.file;

        console.log('✅ 收到头像文件:', {
            userId: userId,
            filename: file.filename,
            size: file.size,
            originalname: file.originalname,
            mimetype: file.mimetype
        });

        // 确保头像上传目录存在
        const avatarDir = 'uploads/avatars';
        if (!fs.existsSync(avatarDir)) {
            fs.mkdirSync(avatarDir, { recursive: true });
        }

        // 构建访问URL
        const fileUrl = `/uploads/avatars/${file.filename}`;
        console.log('生成的头像URL:', fileUrl);

        // 更新数据库（JSON格式）
        const pool = require('./config/database');

        // 获取旧头像信息
        const [users] = await pool.execute(
            'SELECT avatar_url FROM users WHERE id = ?',
            [userId]
        );

        // 处理新头像数据（JSON格式）
        let newAvatarData = [];
        if (users.length > 0 && users[0].avatar_url) {
            try {
                // 尝试解析旧的JSON数据
                newAvatarData = JSON.parse(users[0].avatar_url);
                // 只保留最新的一张头像
                newAvatarData = [fileUrl];
            } catch (e) {
                // 如果是旧格式，创建新数组
                newAvatarData = [fileUrl];
            }
        } else {
            newAvatarData = [fileUrl];
        }

        // 更新数据库
        const [result] = await pool.execute(
            'UPDATE users SET avatar_url = ?, updated_at = NOW() WHERE id = ?',
            [JSON.stringify(newAvatarData), userId]
        );

        console.log(`✅ 用户 ${userId} 的头像已更新，影响行数: ${result.affectedRows}`);

        res.json({
            code: 200,
            message: '上传成功',
            data: {
                url: fileUrl,
                filename: file.filename,
                size: file.size
            }
        });

    } catch (error) {
        console.error('❌ 头像上传处理失败:', error);
        res.status(500).json({
            code: 500,
            message: '上传失败',
            error: error.message
        });
    }
});
// 在 app.use(express.json()) 之前或之后添加
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/users', authenticateToken, async (req, res) => {
    try {
        console.log('=== 获取用户列表 API 被调用 ===');
        console.log('请求参数:', req.query);
        console.log('用户信息:', req.user);

        const pool = require('./config/database');

        // 测试数据库连接
        try {
            const [testResult] = await pool.execute('SELECT 1 as db_test');
            console.log('数据库连接测试成功:', testResult);
        } catch (dbError) {
            console.error('数据库连接失败:', dbError);
            return res.status(500).json({
                code: 500,
                message: '数据库连接失败'
            });
        }

        // 构建查询条件
        let query = `SELECT id, username, real_name, role, phone, email, avatar_url, 
              department, student_id, status, created_at, updated_at
           FROM users WHERE 1=1`;

        const params = [];
        console.log('原始SQL:', query);

        // 搜索功能
        if (req.query.search && req.query.search.trim() !== '') {
            const searchTerm = `%${req.query.search}%`;
            query += ` AND (
                username LIKE ? OR 
                real_name LIKE ? OR 
                phone LIKE ? OR 
                email LIKE ?
            )`;
            params.push(searchTerm, searchTerm, searchTerm, searchTerm);
            console.log('搜索条件:', req.query.search);
        }

        // 角色筛选
        if (req.query.role && req.query.role.trim() !== '') {
            const roles = req.query.role.split(',');
            query += ` AND role IN (${roles.map(() => '?').join(',')})`;
            params.push(...roles);
            console.log('角色筛选:', roles);
        }

        // 状态筛选
        if (req.query.status && req.query.status.trim() !== '') {
            query += ' AND status = ?';
            params.push(req.query.status);
            console.log('状态筛选:', req.query.status);
        }

        // 分页
        const page = parseInt(req.query.page) || 1;
        const pageSize = parseInt(req.query.pageSize) || 20;
        const offset = (page - 1) * pageSize;

        console.log('分页参数 - page:', page, 'pageSize:', pageSize, 'offset:', offset);

        query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
        params.push(pageSize, offset);

        console.log('最终SQL:', query);
        console.log('SQL参数:', params);

        const [users] = await pool.execute(query, params);
        console.log('查询结果条数:', users.length);

        // 获取总数
        let countQuery = 'SELECT COUNT(*) as total FROM users WHERE 1=1';
        const countParams = [];

        // 搜索条件
        if (req.query.search && req.query.search.trim() !== '') {
            const searchTerm = `%${req.query.search}%`;
            countQuery += ` AND (
                username LIKE ? OR 
                real_name LIKE ? OR 
                phone LIKE ? OR 
                email LIKE ?
            )`;
            countParams.push(searchTerm, searchTerm, searchTerm, searchTerm);
        }

        // 角色筛选
        if (req.query.role && req.query.role.trim() !== '') {
            const roles = req.query.role.split(',');
            countQuery += ` AND role IN (${roles.map(() => '?').join(',')})`;
            countParams.push(...roles);
        }

        // 状态筛选
        if (req.query.status && req.query.status.trim() !== '') {
            countQuery += ' AND status = ?';
            countParams.push(req.query.status);
        }

        console.log('总数查询SQL:', countQuery);
        const [countResult] = await pool.execute(countQuery, countParams);
        const total = countResult[0]?.total || 0;
        console.log('用户总数:', total);

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: users,
                total: total,
                page: page,
                pageSize: pageSize
            }
        });

    } catch (error) {
        console.error('获取用户列表错误:', error);
        console.error('错误堆栈:', error.stack);
        res.status(500).json({
            code: 500,
            message: '获取用户列表失败: ' + error.message
        });
    }
});
// ==================== 创建用户API ====================
app.post('/api/users', authenticateToken, async (req, res) => {
    try {
        const {
            username,
            password,
            real_name,
            role = 'student',
            phone,
            email,
            department,
            student_id,
            status = 'active'
        } = req.body;

        console.log('=== 创建用户 ===', { username, role, real_name });

        // 验证必填字段
        if (!username || !password || !real_name) {
            return res.status(400).json({
                code: 400,
                message: '用户名、密码和真实姓名为必填项'
            });
        }

        const pool = require('./config/database');

        // 检查用户名是否已存在
        const [existingUsers] = await pool.execute(
            'SELECT id FROM users WHERE username = ?',
            [username]
        );

        if (existingUsers.length > 0) {
            return res.status(400).json({
                code: 400,
                message: '用户名已存在'
            });
        }

        // 加密密码
        const bcrypt = require('bcrypt');
        const hashedPassword = await bcrypt.hash(password, 10);

        // 插入新用户
        const [result] = await pool.execute(`
            INSERT INTO users (
                username, password, real_name, role, phone, email,
                department, student_id, status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
        `, [username, hashedPassword, real_name, role, phone, email, department, student_id, status]);

        const userId = result.insertId;

        // 获取新创建的用户信息
        const [newUser] = await pool.execute(`
            SELECT id, username, real_name, role, phone, email,
                   department, student_id, status, created_at
            FROM users WHERE id = ?
        `, [userId]);

        res.status(201).json({
            code: 200,
            message: '用户创建成功',
            data: newUser[0]
        });

    } catch (error) {
        console.error('创建用户错误:', error);
        res.status(500).json({
            code: 500,
            message: '创建用户失败: ' + error.message
        });
    }
});

// ==================== 获取单个用户详情API ====================
app.get('/api/users/:id', authenticateToken, async (req, res) => {
    try {
        const userId = req.params.id;
        console.log('=== 获取用户详情 === 用户ID:', userId);

        const pool = require('./config/database');

        // 查询用户信息
        const [users] = await pool.execute(`
            SELECT id, username, real_name, role, phone, email, 
                   avatar_url, department, student_id, status, 
                   created_at, updated_at
            FROM users WHERE id = ?
        `, [userId]);

        if (users.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '用户不存在'
            });
        }

        const user = users[0];

        res.json({
            code: 200,
            message: 'success',
            data: user
        });

    } catch (error) {
        console.error('获取用户详情错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取用户详情失败: ' + error.message
        });
    }
});

// ==================== 更新用户API ====================
app.put('/api/users/:id', authenticateToken, async (req, res) => {
    try {
        const userId = req.params.id;
        const {
            real_name,
            role,
            phone,
            email,
            department,
            student_id,
            status,
            password
        } = req.body;

        console.log('=== 更新用户信息 === 用户ID:', userId);
        console.log('更新数据:', req.body);

        const pool = require('./config/database');

        // 检查用户是否存在
        const [users] = await pool.execute(
            'SELECT id FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '用户不存在'
            });
        }

        // 构建更新字段
        const updateFields = [];
        const updateParams = [];

        if (real_name !== undefined) {
            updateFields.push('real_name = ?');
            updateParams.push(real_name);
        }
        if (role !== undefined) {
            updateFields.push('role = ?');
            updateParams.push(role);
        }
        if (phone !== undefined) {
            updateFields.push('phone = ?');
            updateParams.push(phone);
        }
        if (email !== undefined) {
            updateFields.push('email = ?');
            updateParams.push(email);
        }
        if (department !== undefined) {
            updateFields.push('department = ?');
            updateParams.push(department);
        }
        if (student_id !== undefined) {
            updateFields.push('student_id = ?');
            updateParams.push(student_id);
        }
        if (status !== undefined) {
            updateFields.push('status = ?');
            updateParams.push(status);
        }
        if (password !== undefined && password.trim() !== '') {
            // 加密密码
            const bcrypt = require('bcrypt');
            const hashedPassword = await bcrypt.hash(password, 10);
            updateFields.push('password = ?');
            updateParams.push(hashedPassword);
        }

        if (updateFields.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '没有要更新的字段'
            });
        }

        updateFields.push('updated_at = NOW()');
        updateParams.push(userId);

        // 执行更新
        await pool.execute(
            `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
            updateParams
        );

        res.json({
            code: 200,
            message: '用户信息更新成功'
        });

    } catch (error) {
        console.error('更新用户信息错误:', error);
        res.status(500).json({
            code: 500,
            message: '更新用户信息失败: ' + error.message
        });
    }
});

// ==================== 删除用户API ====================
app.delete('/api/users/:id', authenticateToken, async (req, res) => {
    try {
        const userId = req.params.id;
        const currentUser = req.user;

        console.log('=== 删除用户 === 用户ID:', userId);

        // 检查是否是删除自己
        if (userId == currentUser.id) {
            return res.status(400).json({
                code: 400,
                message: '不能删除自己的账号'
            });
        }

        const pool = require('./config/database');

        // 检查用户是否存在
        const [users] = await pool.execute(
            'SELECT id, role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '用户不存在'
            });
        }

        const targetUser = users[0];

        // 管理员不能删除其他管理员
        if (targetUser.role === 'admin' && currentUser.role !== 'admin') {
            return res.status(403).json({
                code: 403,
                message: '权限不足：不能删除管理员'
            });
        }

        // 执行删除
        await pool.execute(
            'DELETE FROM users WHERE id = ?',
            [userId]
        );

        res.json({
            code: 200,
            message: '用户删除成功'
        });

    } catch (error) {
        console.error('删除用户错误:', error);
        res.status(500).json({
            code: 500,
            message: '删除用户失败: ' + error.message
        });
    }
});

// ==================== 救助申请API ====================

// ==================== 救助申请图片上传配置 ====================

// 确保救助申请图片上传目录存在
const rescueDir = path.join(__dirname, 'uploads', 'rescue');
if (!fs.existsSync(rescueDir)) {
    fs.mkdirSync(rescueDir, { recursive: true });
    console.log(`✅ 创建救助申请图片目录: ${rescueDir}`);
}

// 救助申请图片上传中间件
const rescueUpload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => {
            cb(null, rescueDir);
        },
        filename: (req, file, cb) => {
            const userId = req.user ? req.user.id : 'unknown';
            const timestamp = Date.now();
            const randomStr = Math.random().toString(36).substring(2, 8);
            const ext = path.extname(file.originalname) || '.jpg';
            const filename = `rescue_${userId}_${timestamp}_${randomStr}${ext}`;
            cb(null, filename);
        }
    }),
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB
    }
});

// ==================== 救助申请图片上传接口 ====================

// 救助申请图片上传接口
app.post('/api/miniapp/rescue/upload', authenticateToken, rescueUpload.array('photos', 10), async (req, res) => {
    console.log('🎯 救助申请图片上传接口被调用');

    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '没有上传文件'
            });
        }

        const userId = req.user.id;
        const files = req.files;

        console.log('✅ 收到救助申请图片:', {
            userId: userId,
            fileCount: files.length,
            files: files.map(f => ({
                filename: f.filename,
                size: f.size,
                originalname: f.originalname
            }))
        });

        // 构建图片URL数组
        const photoUrls = files.map(file => {
            return `/uploads/rescue/${file.filename}`;
        });

        res.json({
            code: 200,
            message: '上传成功',
            data: {
                photos: photoUrls,
                count: files.length
            }
        });

    } catch (error) {
        console.error('❌ 救助申请图片上传失败:', error);
        res.status(500).json({
            code: 500,
            message: '上传失败',
            error: error.message
        });
    }
});

// ==================== 修改现有救助申请接口 ====================

// 创建救助申请（支持图片URL数组）
app.post('/api/miniapp/rescue-applications', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const { cat_name, cat_description, location, situation, urgency_level, photos } = req.body;

        console.log('========== 提交救助申请 ==========');
        console.log('用户ID:', userId);
        console.log('猫咪信息:', {
            cat_name,
            location,
            urgency_level,
            photos_count: photos ? photos.length : 0
        });

        const pool = require('./config/database');

        // 验证必填字段
        if (!cat_name || !cat_name.trim()) {
            return res.status(400).json({
                code: 400,
                message: '猫咪名称/特征不能为空'
            });
        }

        if (!location || !location.trim()) {
            return res.status(400).json({
                code: 400,
                message: '位置不能为空'
            });
        }

        if (!situation || !situation.trim()) {
            return res.status(400).json({
                code: 400,
                message: '情况描述不能为空'
            });
        }

        // 处理照片数据
        let photosJson = '[]';
        if (photos) {
            try {
                // 确保photos是有效的JSON字符串或数组
                if (typeof photos === 'string') {
                    // 尝试解析JSON字符串
                    try {
                        const parsed = JSON.parse(photos);
                        if (Array.isArray(parsed)) {
                            photosJson = JSON.stringify(parsed);
                        } else {
                            photosJson = JSON.stringify([parsed]);
                        }
                    } catch (e) {
                        // 如果是逗号分隔的字符串
                        if (photos.includes(',')) {
                            const urls = photos.split(',').map(url => url.trim()).filter(url => url);
                            photosJson = JSON.stringify(urls);
                        } else {
                            photosJson = JSON.stringify([photos]);
                        }
                    }
                } else if (Array.isArray(photos)) {
                    // 已经是数组
                    photosJson = JSON.stringify(photos);
                } else {
                    photosJson = '[]';
                }
            } catch (e) {
                console.error('照片数据处理错误:', e);
                photosJson = '[]';
            }
        }

        console.log('处理后的照片数据:', photosJson);

        // 插入数据库
        const [result] = await pool.execute(
            `INSERT INTO rescue_applications 
            (user_id, cat_name, cat_description, location, situation, photos, urgency_level, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', NOW())`,
            [
                userId,
                cat_name.trim(),
                cat_description ? cat_description.trim() : '',
                location.trim(),
                situation.trim(),
                photosJson,
                urgency_level || 'medium'
            ]
        );

        const applicationId = result.insertId;

        // 获取刚创建的申请详情
        const [applications] = await pool.execute(
            `SELECT r.*, u.real_name as user_name
             FROM rescue_applications r
             LEFT JOIN users u ON r.user_id = u.id
             WHERE r.id = ?`,
            [applicationId]
        );

        const application = applications[0];

        // 解析照片JSON
        if (application.photos) {
            try {
                application.photos = JSON.parse(application.photos);
            } catch (e) {
                application.photos = [];
            }
        }

        // 记录系统日志
        await pool.execute(
            `INSERT INTO system_logs (user_id, action_type, description, ip_address) 
             VALUES (?, ?, ?, ?)`,
            [
                userId,
                'rescue',
                `提交了救助申请：${cat_name}`,
                req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress
            ]
        );

        res.status(201).json({
            code: 200,
            message: '救助申请提交成功',
            data: application
        });

    } catch (error) {
        console.error('提交救助申请错误:', error);
        res.status(500).json({
            code: 500,
            message: '提交救助申请失败',
            error: error.message
        });
    }
});

// 获取救助申请列表（支持分页）
app.get('/api/miniapp/rescue-applications', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const page = parseInt(req.query.page) || 1;
        const pageSize = parseInt(req.query.page_size) || 10;
        const offset = (page - 1) * pageSize;

        const pool = require('./config/database');

        // 获取用户自己的申请列表
        const [applications] = await pool.execute(
            `SELECT r.*, 
                    u.real_name as user_name
             FROM rescue_applications r
             LEFT JOIN users u ON r.user_id = u.id
             WHERE r.user_id = ?
             ORDER BY r.created_at DESC
             LIMIT ? OFFSET ?`,
            [userId, pageSize, offset]
        );

        // 获取总数
        const [countResult] = await pool.execute(
            'SELECT COUNT(*) as total FROM rescue_applications WHERE user_id = ?',
            [userId]
        );

        // 解析每个申请的照片JSON
        applications.forEach(app => {
            if (app.photos) {
                try {
                    app.photos = JSON.parse(app.photos);
                } catch (e) {
                    app.photos = [];
                }
            }
        });

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: applications,
                total: countResult[0].total,
                page: page,
                pageSize: pageSize
            }
        });

    } catch (error) {
        console.error('获取救助申请列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取救助申请列表失败'
        });
    }
});

// 获取单个救助申请详情
app.get('/api/miniapp/rescue-applications/:id', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const applicationId = req.params.id;

        const pool = require('./config/database');

        // 只能查看自己的申请或管理员/队长可以查看所有
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        const user = users[0];
        const isAdminOrLeader = ['admin', 'team_leader'].includes(user.role);

        let query = `SELECT r.*, 
                            u.real_name as user_name,
                            u2.real_name as assigned_to_name
                     FROM rescue_applications r
                     LEFT JOIN users u ON r.user_id = u.id
                     LEFT JOIN users u2 ON r.assigned_to = u2.id
                     WHERE r.id = ?`;

        const params = [applicationId];

        if (!isAdminOrLeader) {
            query += ' AND r.user_id = ?';
            params.push(userId);
        }

        const [applications] = await pool.execute(query, params);

        if (applications.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '救助申请不存在或无权访问'
            });
        }

        const application = applications[0];

        // 解析照片JSON
        if (application.photos) {
            try {
                application.photos = JSON.parse(application.photos);
            } catch (e) {
                application.photos = [];
            }
        }

        res.json({
            code: 200,
            message: 'success',
            data: application
        });

    } catch (error) {
        console.error('获取救助申请详情错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取救助申请详情失败'
        });
    }
});

// 更新救助申请状态
app.put('/api/miniapp/rescue-applications/:id', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const applicationId = req.params.id;
        const { status, feedback } = req.body;

        const pool = require('./config/database');

        // 检查申请是否存在
        const [applications] = await pool.execute(
            'SELECT * FROM rescue_applications WHERE id = ?',
            [applicationId]
        );

        if (applications.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '救助申请不存在'
            });
        }

        const application = applications[0];

        // 权限检查：只有管理员、队长或申请创建者可以更新
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        const user = users[0];
        const isAdminOrLeader = ['admin', 'team_leader'].includes(user.role);
        const isOwner = application.user_id === userId;

        if (!isAdminOrLeader && !isOwner) {
            return res.status(403).json({
                code: 403,
                message: '无权更新此救助申请'
            });
        }

        // 如果是申请者自己，只能更新某些字段
        const updateFields = [];
        const updateValues = [];

        if (status !== undefined) {
            // 申请者只能更新为 completed 或 rejected
            if (isOwner) {
                if (!['completed', 'rejected'].includes(status)) {
                    return res.status(403).json({
                        code: 403,
                        message: '申请者只能将状态更新为已完成或已拒绝'
                    });
                }
            }
            updateFields.push('status = ?');
            updateValues.push(status);
        }

        if (feedback !== undefined) {
            updateFields.push('feedback = ?');
            updateValues.push(feedback);
        }

        if (updateFields.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '没有要更新的字段'
            });
        }

        updateFields.push('updated_at = CURRENT_TIMESTAMP');
        updateValues.push(applicationId);

        const [result] = await pool.execute(
            `UPDATE rescue_applications SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        // 记录系统日志
        await pool.execute(
            `INSERT INTO system_logs (user_id, action_type, description, ip_address) 
             VALUES (?, ?, ?, ?)`,
            [
                userId,
                'rescue',
                `更新了救助申请 #${applicationId} 的状态为：${status || '未指定'}`,
                req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress
            ]
        );

        res.json({
            code: 200,
            message: '更新成功',
            data: {
                affectedRows: result.affectedRows
            }
        });

    } catch (error) {
        console.error('更新救助申请错误:', error);
        res.status(500).json({
            code: 500,
            message: '更新失败'
        });
    }
});


// 分配救助申请并创建任务
// 在分配接口中添加创建任务的逻辑
app.put('/api/miniapp/rescue-applications/:id/assign', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const { assigned_to, status = 'assigned', task_title, task_type, priority, due_date } = req.body;

        if (!assigned_to) {
            return res.status(400).json({
                code: 400,
                message: '请指定分配队员'
            });
        }

        const pool = require('./config/database');

        // 开启事务
        const connection = await pool.getConnection();
        await connection.beginTransaction();

        try {
            // 1. 获取救助申请信息
            const [rescues] = await connection.execute(
                `SELECT * FROM rescue_applications WHERE id = ?`,
                [req.params.id]
            );

            if (rescues.length === 0) {
                throw new Error('救助申请不存在');
            }

            const rescue = rescues[0];

            // 2. 更新救助申请状态
            await connection.execute(
                `UPDATE rescue_applications 
                 SET assigned_to = ?, status = ?, updated_at = NOW()
                 WHERE id = ?`,
                [assigned_to, status, req.params.id]
            );

            // 3. 创建任务
            const taskTitle = task_title || `救助${rescue.cat_name || '猫咪'}`;
            const description = `救助申请：${rescue.cat_name || '猫咪'}，位置：${rescue.location}。情况：${rescue.situation}`;

            const [taskResult] = await connection.execute(
                `INSERT INTO tasks 
                (title, description, assigned_by, assigned_to, rescue_id, 
                 task_type, priority, status, due_date, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
                [
                    taskTitle,
                    description,
                    req.userId, // 当前操作用户（队长）
                    assigned_to,
                    req.params.id,
                    task_type || 'rescue',
                    priority || (rescue.urgency_level === 'high' ? 'high' : 'medium'),
                    'pending',
                    due_date || new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) // 3天后
                ]
            );

            const taskId = taskResult.insertId;

            // 提交事务
            await connection.commit();

            res.json({
                code: 200,
                message: '分配成功',
                data: {
                    task_id: taskId,
                    rescue_id: req.params.id
                }
            });

        } catch (error) {
            // 回滚事务
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

    } catch (error) {
        console.error('分配救助申请错误:', error);
        res.status(500).json({
            code: 500,
            message: '分配失败',
            error: error.message
        });
    }
});
// 拒绝救助申请
app.put('/api/miniapp/rescue-applications/:id/status', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const { status, feedback } = req.body;
        const rescueId = req.params.id;

        if (!status) {
            return res.status(400).json({
                code: 400,
                message: '状态不能为空'
            });
        }

        const pool = require('./config/database');

        const [result] = await pool.execute(
            `UPDATE rescue_applications 
             SET status = ?, feedback = ?, updated_at = NOW()
             WHERE id = ?`,
            [status, feedback || null, rescueId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                code: 404,
                message: '救助申请不存在'
            });
        }

        res.json({
            code: 200,
            message: '操作成功'
        });
    } catch (error) {
        console.error('更新救助申请状态错误:', error);
        res.status(500).json({
            code: 500,
            message: '操作失败'
        });
    }
});

// 在你的 Express 路由文件中添加

// 更新用户状态
// 将第1418行改为：
app.put('/users/:id/status', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const userId = parseInt(req.params.id);
        const { status } = req.body;

        // 验证状态值
        const validStatuses = ['active', 'inactive', 'banned'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ code: 400, message: '无效的状态值' });
        }

        const pool = require('./config/database');

        // 检查用户是否存在
        const [users] = await pool.execute('SELECT * FROM users WHERE id = ?', [userId]);
        if (users.length === 0) {
            return res.status(404).json({ code: 404, message: '用户不存在' });
        }

        const user = users[0];

        // 权限检查：不能修改自己的状态
        if (userId === req.userId) {
            return res.status(403).json({ code: 403, message: '不能修改自己的状态' });
        }

        // 权限检查：队长不能修改其他队长的状态（只有管理员可以）
        const [currentUser] = await pool.execute('SELECT role FROM users WHERE id = ?', [req.userId]);
        if (currentUser[0].role === 'team_leader' && user.role === 'team_leader' && userId !== req.userId) {
            return res.status(403).json({ code: 403, message: '只有管理员可以修改其他队长的状态' });
        }

        // 权限检查：队长不能修改管理员的状态
        if (currentUser[0].role === 'team_leader' && user.role === 'admin') {
            return res.status(403).json({ code: 403, message: '无权修改管理员状态' });
        }

        // 更新用户状态
        await pool.execute(
            'UPDATE users SET status = ?, updated_at = NOW() WHERE id = ?',
            [status, userId]
        );

        // 获取更新后的用户
        const [updatedUser] = await pool.execute('SELECT * FROM users WHERE id = ?', [userId]);

        res.json({
            code: 200,
            message: '状态更新成功',
            data: updatedUser[0]
        });

    } catch (error) {
        console.error('更新用户状态失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// ==================== 领养申请API ====================
app.get('/api/adoption-applications', authenticateToken, async (req, res) => {
    try {
        const pool = require('./config/database');

        // 构建查询条件
        let query = `SELECT a.*, 
            u.real_name as user_name,
            c.name as cat_name,
            u2.real_name as reviewed_by_name
           FROM adoption_applications a
           LEFT JOIN users u ON a.user_id = u.id
           LEFT JOIN cats c ON a.cat_id = c.id
           LEFT JOIN users u2 ON a.reviewed_by = u2.id
           WHERE 1=1`;

        const params = [];

        // 状态筛选
        if (req.query.status) {
            const statuses = req.query.status.split(',');
            query += ` AND a.status IN (${statuses.map(() => '?').join(',')})`;
            params.push(...statuses);
        }

        // 分页
        const page = parseInt(req.query.page) || 1;
        const pageSize = parseInt(req.query.pageSize) || 20;
        const offset = (page - 1) * pageSize;

        query += ' ORDER BY a.created_at DESC LIMIT ? OFFSET ?';
        params.push(pageSize, offset);

        const [applications] = await pool.execute(query, params);

        // 解析照片JSON
        applications.forEach(app => {
            if (app.proof_photos) {
                try {
                    app.proof_photos = JSON.parse(app.proof_photos);
                } catch (e) {
                    app.proof_photos = [];
                }
            }
        });

        // 获取总数
        let countQuery = 'SELECT COUNT(*) as total FROM adoption_applications WHERE 1=1';
        const countParams = [];

        if (req.query.status) {
            const statuses = req.query.status.split(',');
            countQuery += ` AND status IN (${statuses.map(() => '?').join(',')})`;
            countParams.push(...statuses);
        }

        const [countResult] = await pool.execute(countQuery, countParams);

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: applications,
                total: countResult[0].total,
                page: page,
                pageSize: pageSize
            }
        });
    } catch (error) {
        console.error('获取领养申请列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取领养申请列表失败'
        });
    }
});

// 在获取领养申请详情时，修复图片路径
app.get('/api/adoption-applications/:id', authenticateToken, async (req, res) => {
    try {
        const pool = require('./config/database');

        const [applications] = await pool.execute(`
            SELECT aa.*,
                   u1.real_name as applicant_name,
                   u1.phone as applicant_phone,
                   u1.email as applicant_email,
                   u2.real_name as reviewer_name,
                   c.name as cat_name,
                   c.avatar_url as cat_avatar
            FROM adoption_applications aa
            LEFT JOIN users u1 ON aa.user_id = u1.id
            LEFT JOIN users u2 ON aa.reviewed_by = u2.id
            LEFT JOIN cats c ON aa.cat_id = c.id
            WHERE aa.id = ?
        `, [req.params.id]);

        if (applications.length === 0) {
            return res.status(404).json({ code: 404, message: '领养申请不存在' });
        }

        const application = applications[0];

        // 修复证明材料照片路径
        if (application.proof_photos) {
            try {
                let proofPhotos = typeof application.proof_photos === 'string'
                    ? JSON.parse(application.proof_photos)
                    : application.proof_photos;

                // 修复每个图片路径
                if (Array.isArray(proofPhotos)) {
                    proofPhotos = proofPhotos.map(photo => {
                        if (!photo) return null;

                        // 如果路径以 tmp/ 开头，修正为正确的路径
                        if (photo.startsWith('tmp/')) {
                            return '/uploads/' + photo.replace('tmp/', '');
                        }

                        // 如果是相对路径，添加基础路径
                        if (!photo.startsWith('http') && !photo.startsWith('/')) {
                            return '/uploads/' + photo;
                        }

                        return photo;
                    }).filter(photo => photo !== null);

                    application.proof_photos = proofPhotos;
                }
            } catch (e) {
                console.error('修复照片路径失败:', e);
                application.proof_photos = [];
            }
        }

        // 修复猫咪头像路径
        if (application.cat_avatar) {
            if (application.cat_avatar.startsWith('tmp/')) {
                application.cat_avatar = '/uploads/' + application.cat_avatar.replace('tmp/', '');
            }
        }

        res.json({
            code: 200,
            message: '获取成功',
            data: application
        });

    } catch (error) {
        console.error('获取详情失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});
// ==================== 任务API ====================
app.get('/api/tasks', authenticateToken, async (req, res) => {
    try {
        const pool = require('./config/database');

        // 构建查询条件
        let query = `SELECT t.*, 
            u1.real_name as assigned_by_name,
            u2.real_name as assigned_to_name,
            c.name as cat_name,
            r.cat_name as rescue_cat_name
           FROM tasks t
           LEFT JOIN users u1 ON t.assigned_by = u1.id
           LEFT JOIN users u2 ON t.assigned_to = u2.id
           LEFT JOIN cats c ON t.cat_id = c.id
           LEFT JOIN rescue_applications r ON t.rescue_id = r.id
           WHERE 1=1`;

        const params = [];

        // 分配人筛选
        if (req.query.assigned_to) {
            query += ' AND t.assigned_to = ?';
            params.push(req.query.assigned_to);
        }

        // 状态筛选
        if (req.query.status) {
            query += ' AND t.status = ?';
            params.push(req.query.status);
        }

        // 任务类型筛选
        if (req.query.task_type) {
            query += ' AND t.task_type = ?';
            params.push(req.query.task_type);
        }

        // 分页
        const page = parseInt(req.query.page) || 1;
        const pageSize = parseInt(req.query.pageSize) || 20;
        const offset = (page - 1) * pageSize;

        query += ' ORDER BY t.created_at DESC LIMIT ? OFFSET ?';
        params.push(pageSize, offset);

        const [tasks] = await pool.execute(query, params);

        // 获取总数
        let countQuery = 'SELECT COUNT(*) as total FROM tasks WHERE 1=1';
        const countParams = [];

        if (req.query.assigned_to) {
            countQuery += ' AND assigned_to = ?';
            countParams.push(req.query.assigned_to);
        }

        if (req.query.status) {
            countQuery += ' AND status = ?';
            countParams.push(req.query.status);
        }

        if (req.query.task_type) {
            countQuery += ' AND task_type = ?';
            countParams.push(req.query.task_type);
        }

        const [countResult] = await pool.execute(countQuery, countParams);

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: tasks,
                total: countResult[0].total,
                page: page,
                pageSize: pageSize
            }
        });
    } catch (error) {
        console.error('获取任务列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取任务列表失败'
        });
    }
});

app.get('/api/tasks/:id', authenticateToken, async (req, res) => {
    try {
        const pool = require('./config/database');

        const [tasks] = await pool.execute(
            `SELECT t.*, 
            u1.real_name as assigned_by_name,
            u2.real_name as assigned_to_name,
            c.name as cat_name,
            r.cat_name as rescue_cat_name
       FROM tasks t
       LEFT JOIN users u1 ON t.assigned_by = u1.id
       LEFT JOIN users u2 ON t.assigned_to = u2.id
       LEFT JOIN cats c ON t.cat_id = c.id
       LEFT JOIN rescue_applications r ON t.rescue_id = r.id
       WHERE t.id = ?`,
            [req.params.id]
        );

        if (tasks.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '任务不存在'
            });
        }

        res.json({
            code: 200,
            message: 'success',
            data: tasks[0]
        });
    } catch (error) {
        console.error('获取任务详情错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取任务详情失败'
        });
    }
});

app.post('/api/tasks', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const {
            title, description, assigned_to,
            cat_id, rescue_id, task_type,
            priority, due_date
        } = req.body;

        if (!title || !assigned_to) {
            return res.status(400).json({
                code: 400,
                message: '请填写任务标题并指定执行人'
            });
        }

        const pool = require('./config/database');

        const [result] = await pool.execute(
            `INSERT INTO tasks (
                title, description, assigned_by, assigned_to,
                cat_id, rescue_id, task_type, priority,
                status, due_date, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
                title,
                description || null,
                req.userId,
                assigned_to,
                cat_id || null,
                rescue_id || null,
                task_type || 'other',
                priority || 'medium',
                'pending',
                due_date || null
            ]
        );

        res.status(201).json({
            code: 200,
            message: '创建任务成功',
            data: {
                id: result.insertId
            }
        });
    } catch (error) {
        console.error('创建任务错误:', error);
        res.status(500).json({
            code: 500,
            message: '创建任务失败'
        });
    }
});

app.put('/api/tasks/:id', authenticateToken, async (req, res) => {
    try {
        const { status, feedback } = req.body;
        const taskId = req.params.id;
        const userId = req.userId;
        const userRole = req.userRole; // 假设中间件添加了这个

        const pool = require('./config/database');

        // 1. 先获取任务信息
        const [tasks] = await pool.execute(
            `SELECT * FROM tasks WHERE id = ?`,
            [taskId]
        );

        if (tasks.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '任务不存在'
            });
        }

        const task = tasks[0];

        // 2. 权限检查：队长可以更新任何任务，队员只能更新分配给自己的任务
        if (userRole !== 'team_leader' && userRole !== 'admin') {
            if (task.assigned_to !== userId) {
                return res.status(403).json({
                    code: 403,
                    message: '您只能更新分配给自己的任务'
                });
            }
        }

        // 3. 状态转换规则检查（可选）
        const allowedTransitions = {
            'pending': ['in_progress', 'cancelled'],
            'in_progress': ['completed', 'cancelled'],
            'completed': [],
            'cancelled': []
        };

        if (status && allowedTransitions[task.status] &&
            !allowedTransitions[task.status].includes(status)) {
            return res.status(400).json({
                code: 400,
                message: `不能从"${task.status}"状态转换到"${status}"状态`
            });
        }

        // 4. 构建更新字段
        const updateFields = [];
        const updateValues = [];

        if (status) {
            updateFields.push('status = ?');
            updateValues.push(status);
        }

        if (feedback !== undefined) {
            updateFields.push('feedback = ?');
            updateValues.push(feedback);
        }

        // 如果是完成任务，设置完成时间
        if (status === 'completed') {
            updateFields.push('completed_at = NOW()');
        }

        // 5. 执行更新
        updateValues.push(taskId);

        const query = `UPDATE tasks SET ${updateFields.join(', ')} WHERE id = ?`;
        const [result] = await pool.execute(query, updateValues);

        res.json({
            code: 200,
            message: '更新成功',
            data: { id: taskId }
        });

    } catch (error) {
        console.error('更新任务错误:', error);
        res.status(500).json({
            code: 500,
            message: '更新任务失败',
            error: error.message
        });
    }
});
// ==================== 动态API ==================


// 辅助函数：从内容中提取猫咪信息
// 加强版的提取函数
function extractCatInfoFromContent(content) {
    const info = {
        name: '',
        color: '',
        age: '',
        gender: 'unknown',
        health: 'unknown',
        location: '',
        personality: ''
    };

    if (!content || typeof content !== 'string') {
        console.log('❌ 内容为空或不是字符串');
        return info;
    }

    console.log('🔍 开始提取内容:', content.substring(0, 100));

    // 多种方式提取猫咪名称
    const namePatterns = [
        /猫咪[：:]\s*(\S+)/,      // 猫咪：小白
        /猫名[：:]\s*(\S+)/,      // 猫名：小白  
        /名称[：:]\s*(\S+)/,      // 名称：小白
        /叫(\S+)猫/,              // 叫小白的猫
        /发现(\S+)猫/,            // 发现小白猫
        /看到(\S+)猫/             // 看到小猫
    ];

    for (const pattern of namePatterns) {
        const match = content.match(pattern);
        if (match && match[1]) {
            info.name = match[1];
            console.log(`✅ 从模式 ${pattern} 找到名称: ${info.name}`);
            break;
        }
    }

    // 如果没找到名称，尝试其他方法
    if (!info.name) {
        console.log('⚠️ 未从内容中找到猫咪名称');

        // 尝试查找常见猫咪名字
        const commonCatNames = ['小白', '小黑', '小橘', '大橘', '花花', '咪咪', '喵喵'];
        for (const name of commonCatNames) {
            if (content.includes(name)) {
                info.name = name;
                console.log(`✅ 找到常见名称: ${info.name}`);
                break;
            }
        }
    }

    // 提取颜色
    const colorPatterns = [
        /颜色[：:]\s*(\S+)/,
        /毛色[：:]\s*(\S+)/,
        /(\S+)色猫/,
        /(\S+)色的/
    ];

    for (const pattern of colorPatterns) {
        const match = content.match(pattern);
        if (match && match[1]) {
            info.color = match[1];
            console.log(`✅ 找到颜色: ${info.color}`);
            break;
        }
    }

    // 提取年龄
    const ageMatch = content.match(/年龄[：:]\s*(\S+岁?|\d+[个月岁])/);
    if (ageMatch) {
        info.age = ageMatch[1];
        console.log(`✅ 找到年龄: ${info.age}`);
    }

    // 提取性别
    if (content.includes('公') || content.includes('男') || content.includes('雄性')) {
        info.gender = 'male';
        console.log(`✅ 判断性别为: ${info.gender}`);
    } else if (content.includes('母') || content.includes('女') || content.includes('雌性')) {
        info.gender = 'female';
        console.log(`✅ 判断性别为: ${info.gender}`);
    }

    // 提取健康状态
    if (content.includes('健康') || content.includes('良好') || content.includes('正常')) {
        info.health = 'healthy';
    } else if (content.includes('生病') || content.includes('不适') || content.includes('受伤')) {
        info.health = 'ill';
    } else if (content.includes('康复') || content.includes('恢复')) {
        info.health = 'recovering';
    }

    // 提取位置
    const locationPatterns = [
        /位置[：:]\s*([^，。,.]+)/,
        /地点[：:]\s*([^，。,.]+)/,
        /在(\S+)附近/,
        /在(\S+)看到/
    ];

    for (const pattern of locationPatterns) {
        const match = content.match(pattern);
        if (match && match[1]) {
            info.location = match[1];
            console.log(`✅ 找到位置: ${info.location}`);
            break;
        }
    }

    // 提取性格
    const personalityKeywords = ['温顺', '亲人', '怕生', '活泼', '安静', '贪吃', '胆小'];
    for (const keyword of personalityKeywords) {
        if (content.includes(keyword)) {
            info.personality = keyword;
            console.log(`✅ 找到性格: ${info.personality}`);
            break;
        }
    }

    console.log('📊 提取结果:', info);
    return info;
}
app.get('/api/cat-posts', async (req, res) => {
    console.log('📥 收到猫咪动态请求（完整关联版）');

    try {
        const { page = 1, page_size = 10 } = req.query;
        const offset = (page - 1) * page_size;

        // 完整的JOIN查询，获取所有相关数据
        const sql = `
            SELECT 
                -- 帖子基本信息
                p.id,
                p.user_id,
                p.title,
                p.content,
                p.photos as post_photos,
                p.location as post_location,
                p.cat_id,
                p.status,  -- 直接使用数据库的状态字段
                p.like_count,
                p.comment_count,
                p.view_count,
                p.created_at,
                p.updated_at,
                
                -- 用户信息
                u.username,
                u.real_name as author_name,
                u.phone as author_phone,
                u.email as author_email,
                u.avatar_url as user_avatar,
                
                -- 猫咪信息
                c.name as cat_name,
                c.avatar_url as cat_avatar_url,
                c.photos as cat_photos,
                c.gender,
                c.age,
                c.color,
                c.health_status,
                c.personality,
                c.sterilization_status,
                c.vaccination_status,
                c.location as cat_location,
                c.current_status,
                c.description as cat_description,
                c.adoption_status,
                c.rescue_status
            FROM posts p
            LEFT JOIN users u ON p.user_id = u.id
            LEFT JOIN cats c ON p.cat_id = c.id
            WHERE p.status != 'deleted'  -- 排除已删除的
            ORDER BY p.created_at DESC 
            LIMIT ? OFFSET ?
        `;

        const [posts] = await pool.execute(sql, [parseInt(page_size), offset]);

        const [countResult] = await pool.execute(
            "SELECT COUNT(*) as total FROM posts WHERE status != 'deleted'"
        );
        const total = countResult[0]?.total || 0;

        console.log(`✅ 查询成功: ${posts.length} 条记录`);

        // 处理每条数据
        const processedPosts = posts.map(post => {
            // 处理帖子照片
            let photos = [];
            let photoCount = 0;

            // 优先使用猫咪的照片
            if (post.cat_photos && typeof post.cat_photos === 'string') {
                try {
                    const catPhotosStr = post.cat_photos.trim();
                    if (catPhotosStr.startsWith('[') && catPhotosStr.endsWith(']')) {
                        const parsed = JSON.parse(catPhotosStr);
                        if (Array.isArray(parsed) && parsed.length > 0) {
                            photos = parsed.map(url => ({
                                photo_url: url.trim(),
                                description: '猫咪照片'
                            }));
                            photoCount = photos.length;
                        }
                    }
                } catch (e) {
                    console.warn('猫咪照片解析失败:', e.message);
                }
            }

            // 如果没有猫咪照片，使用帖子照片
            if (photoCount === 0 && post.post_photos && typeof post.post_photos === 'string') {
                try {
                    const postPhotosStr = post.post_photos.trim();
                    if (postPhotosStr.startsWith('[') && postPhotosStr.endsWith(']')) {
                        const parsed = JSON.parse(postPhotosStr);
                        if (Array.isArray(parsed) && parsed.length > 0) {
                            photos = parsed.map(url => ({
                                photo_url: url.trim(),
                                description: '动态照片'
                            }));
                            photoCount = photos.length;
                        }
                    }
                } catch (e) {
                    console.warn('帖子照片解析失败:', e.message);
                }
            }

            // 构建返回对象 - 注意：直接使用数据库的status字段
            return {
                // 基础信息
                id: post.id,
                user_id: post.user_id,
                username: post.username || `user${post.user_id}`,
                author_name: post.author_name || `用户${post.user_id}`,
                author_phone: post.author_phone || '',
                author_email: post.author_email || '',

                // 动态信息 - 直接使用数据库状态，不需要映射
                type: 'cat_report',
                status: post.status || 'pending',  // 直接使用
                created_at: post.created_at,

                // 猫咪信息
                cat_id: post.cat_id,
                cat_name: post.cat_name || '未命名猫咪',
                avatar_url: post.cat_avatar_url || '',
                color: post.color || '未知',
                age: post.age || '未知',
                gender: post.gender || 'unknown',
                health_status: post.health_status || 'unknown',
                sterilization_status: post.sterilization_status || 'unknown',
                vaccination_status: post.vaccination_status || 'unknown',
                location: post.cat_location || post.post_location || '校园内',
                current_status: post.current_status || 'in_campus',
                personality: post.personality || '未知',
                description: post.cat_description || post.content || '暂无描述',

                // 照片信息
                photo_count: photoCount,
                photos: photos.slice(0, 3),

                // 标题和统计
                title: post.title || `猫咪动态 #${post.id}`,
                like_count: post.like_count || 0,
                comment_count: post.comment_count || 0,
                view_count: post.view_count || 0,

                // 时间信息
                updated_at: post.updated_at
            };
        });

        res.json({
            code: 200,
            message: '获取动态列表成功',
            data: {
                list: processedPosts,
                total: total,
                page: parseInt(page),
                page_size: parseInt(page_size),
                total_pages: Math.ceil(total / page_size)
            }
        });

    } catch (error) {
        console.error('💥 获取猫咪动态失败:', error);
        res.json({
            code: 200,
            message: '获取数据成功',
            data: {
                list: [],
                total: 0,
                page: 1,
                page_size: 10,
                total_pages: 0
            }
        });
    }
});
// 审核单个动态API
app.post('/api/cat-posts/:id/review', async (req, res) => {
    try {
        const postId = req.params.id;
        const { action, reason } = req.body;

        // 验证参数
        if (!action || !['approve', 'reject'].includes(action)) {
            return res.status(400).json({
                code: 400,
                message: '无效的操作类型'
            });
        }

        // 决定新的状态
        const newStatus = action === 'approve' ? 'approved' : 'rejected';

        // 更新数据库
        const [result] = await pool.execute(
            'UPDATE posts SET status = ?, updated_at = NOW() WHERE id = ?',
            [newStatus, postId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                code: 404,
                message: '未找到该动态'
            });
        }

        res.json({
            code: 200,
            message: action === 'approve' ? '审核通过' : '审核拒绝',
            data: {
                id: postId,
                status: newStatus,
                action: action,
                reviewed_at: new Date().toISOString()
            }
        });

    } catch (error) {
        console.error('审核失败:', error);
        res.status(500).json({
            code: 500,
            message: '审核失败',
            error: error.message
        });
    }
});

// 批量审核API
app.post('/api/cat-posts/batch-review', async (req, res) => {
    try {
        const { ids, action, reason } = req.body;

        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '请选择要审核的动态'
            });
        }

        if (!action || !['approve', 'reject'].includes(action)) {
            return res.status(400).json({
                code: 400,
                message: '无效的操作类型'
            });
        }

        const newStatus = action === 'approve' ? 'approved' : 'rejected';

        // 构建SQL语句
        const placeholders = ids.map(() => '?').join(',');
        const sql = `UPDATE posts SET status = ?, updated_at = NOW() WHERE id IN (${placeholders})`;

        // 执行更新
        const [result] = await pool.execute(sql, [newStatus, ...ids]);

        res.json({
            code: 200,
            message: `成功${action === 'approve' ? '通过' : '拒绝'} ${result.affectedRows} 个动态`,
            data: {
                affected_rows: result.affectedRows,
                status: newStatus,
                action: action
            }
        });

    } catch (error) {
        console.error('批量审核失败:', error);
        res.status(500).json({
            code: 500,
            message: '批量审核失败',
            error: error.message
        });
    }
});
// 删除单个猫咪动态 - 修复：使用 posts 表
app.delete('/api/cat-posts/:id', authenticateToken, async (req, res) => {
    try {
        const postId = req.params.id;
        const userId = req.userId;

        // 检查权限
        const canDelete = await checkUserPermission(userId, ['admin', 'team_leader']);
        if (!canDelete) {
            return res.status(403).json({
                code: 403,
                message: '需要管理员或队长权限'
            });
        }

        const pool = require('./config/database');

        // 🔥 修复：使用 posts 表，不是 cat_posts
        const [posts] = await pool.execute(
            'SELECT * FROM posts WHERE id = ?',
            [postId]
        );

        if (posts.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '猫咪动态不存在'
            });
        }

        // 🔥 修复：删除 posts 表中的记录
        const [result] = await pool.execute(
            'DELETE FROM posts WHERE id = ?',
            [postId]
        );

        if (result.affectedRows === 0) {
            return res.status(500).json({
                code: 500,
                message: '删除失败'
            });
        }

        res.json({
            code: 200,
            message: '删除成功'
        });

    } catch (error) {
        console.error('删除猫咪动态错误:', error);
        res.status(500).json({
            code: 500,
            message: '删除失败'
        });
    }
});

// 批量删除猫咪动态 - 修复：使用 posts 表
app.post('/api/cat-posts/batch-delete', authenticateToken, async (req, res) => {
    try {
        const { ids, reason } = req.body;
        const userId = req.userId;

        // 检查权限
        const canDelete = await checkUserPermission(userId, ['admin', 'team_leader']);
        if (!canDelete) {
            return res.status(403).json({
                code: 403,
                message: '需要管理员或队长权限'
            });
        }

        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '请选择要删除的动态'
            });
        }

        const pool = require('./config/database');

        // 🔥 修复：批量删除 posts 表中的记录
        const placeholders = ids.map(() => '?').join(',');
        const [result] = await pool.execute(
            `DELETE FROM posts WHERE id IN (${placeholders})`,
            ids
        );

        res.json({
            code: 200,
            message: `成功删除 ${result.affectedRows} 条动态`
        });

    } catch (error) {
        console.error('批量删除猫咪动态错误:', error);
        res.status(500).json({
            code: 500,
            message: '批量删除失败'
        });
    }
});
// ==================== 通知API ====================
app.get('/api/notifications', authenticateToken, async (req, res) => {
    try {
        const pool = require('./config/database');

        const [notifications] = await pool.execute(
            `SELECT n.*, u.real_name as created_by_name
       FROM notifications n

       LEFT JOIN users u ON n.created_by = u.id
       WHERE n.is_active = TRUE
       ORDER BY n.created_at DESC
       LIMIT 20`
        );

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: notifications,
                total: notifications.length
            }
        });
    } catch (error) {
        console.error('获取通知列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取通知列表失败'
        });
    }
});

app.get('/api/notifications/:id', authenticateToken, async (req, res) => {
    try {
        const pool = require('./config/database');

        const [notifications] = await pool.execute(
            `SELECT n.*, u.real_name as created_by_name
       FROM notifications n
       LEFT JOIN users u ON n.created_by = u.id
       WHERE n.id = ?`,
            [req.params.id]
        );

        if (notifications.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '通知不存在'
            });
        }

        res.json({
            code: 200,
            message: 'success',
            data: notifications[0]
        });
    } catch (error) {
        console.error('获取通知详情错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取通知详情失败'
        });
    }
});

app.post('/api/notifications', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const {
            title, content, type, target_role,
            is_urgent, is_active
        } = req.body;

        if (!title || !content) {
            return res.status(400).json({
                code: 400,
                message: '请填写通知标题和内容'
            });
        }

        const pool = require('./config/database');

        const [result] = await pool.execute(
            `INSERT INTO notifications (
                title, content, type, target_role,
                is_urgent, is_active, created_by, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
            [
                title,
                content,
                type || 'system',
                target_role || 'all',
                is_urgent || false,
                is_active || true,
                req.userId
            ]
        );

        res.status(201).json({
            code: 200,
            message: '发布通知成功',
            data: {
                id: result.insertId
            }
        });
    } catch (error) {
        console.error('发布通知错误:', error);
        res.status(500).json({
            code: 500,
            message: '发布通知失败'
        });
    }
});

app.put('/api/notifications/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const {
            title, content, type, target_role,
            is_urgent, is_active
        } = req.body;

        const pool = require('./config/database');

        const updateFields = [];
        const updateValues = [];

        if (title !== undefined) { updateFields.push('title = ?'); updateValues.push(title); }
        if (content !== undefined) { updateFields.push('content = ?'); updateValues.push(content); }
        if (type !== undefined) { updateFields.push('type = ?'); updateValues.push(type); }
        if (target_role !== undefined) { updateFields.push('target_role = ?'); updateValues.push(target_role); }
        if (is_urgent !== undefined) { updateFields.push('is_urgent = ?'); updateValues.push(is_urgent); }
        if (is_active !== undefined) { updateFields.push('is_active = ?'); updateValues.push(is_active); }

        if (updateFields.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '没有要更新的字段'
            });
        }

        updateValues.push(req.params.id);

        const [result] = await pool.execute(
            `UPDATE notifications SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                code: 404,
                message: '通知不存在'
            });
        }

        res.json({
            code: 200,
            message: '更新通知成功'
        });
    } catch (error) {
        console.error('更新通知错误:', error);
        res.status(500).json({
            code: 500,
            message: '更新通知失败'
        });
    }
});

app.delete('/api/notifications/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const pool = require('./config/database');

        const [result] = await pool.execute(
            'DELETE FROM notifications WHERE id = ?',
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                code: 404,
                message: '通知不存在'
            });
        }

        res.json({
            code: 200,
            message: '删除通知成功'
        });
    } catch (error) {
        console.error('删除通知错误:', error);
        res.status(500).json({
            code: 500,
            message: '删除通知失败'
        });
    }
});

// ==================== 领养反馈API ====================
app.get('/api/adoption-feedbacks', authenticateToken, async (req, res) => {
    try {
        const pool = require('./config/database');

        const [feedbacks] = await pool.execute(
            `SELECT f.*, 
            a.cat_id,
            c.name as cat_name,
            u.real_name as user_name,
            u2.real_name as reviewed_by_name
       FROM adoption_feedbacks f
       LEFT JOIN adoption_applications a ON f.adoption_id = a.id
       LEFT JOIN cats c ON a.cat_id = c.id
       LEFT JOIN users u ON a.user_id = u.id
       LEFT JOIN users u2 ON f.reviewed_by = u2.id
       ORDER BY f.submitted_at DESC
       LIMIT 20`
        );

        // 解析照片JSON
        feedbacks.forEach(feedback => {
            if (feedback.photos) {
                try {
                    feedback.photos = JSON.parse(feedback.photos);
                } catch (e) {
                    feedback.photos = [];
                }
            }
        });

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: feedbacks,
                total: feedbacks.length
            }
        });
    } catch (error) {
        console.error('获取领养反馈列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取领养反馈列表失败'
        });
    }
});

app.get('/api/adoption-feedbacks/:id', authenticateToken, async (req, res) => {
    try {
        const pool = require('./config/database');

        const [feedbacks] = await pool.execute(
            `SELECT f.*, 
            a.cat_id,
            c.name as cat_name,
            u.real_name as user_name,
            u2.real_name as reviewed_by_name
       FROM adoption_feedbacks f
       LEFT JOIN adoption_applications a ON f.adoption_id = a.id
       LEFT JOIN cats c ON a.cat_id = c.id
       LEFT JOIN users u ON a.user_id = u.id
       LEFT JOIN users u2 ON f.reviewed_by = u2.id
       WHERE f.id = ?`,
            [req.params.id]
        );

        if (feedbacks.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '领养反馈不存在'
            });
        }

        const feedback = feedbacks[0];

        // 解析照片JSON
        if (feedback.photos) {
            try {
                feedback.photos = JSON.parse(feedback.photos);
            } catch (e) {
                feedback.photos = [];
            }
        }

        res.json({
            code: 200,
            message: 'success',
            data: feedback
        });
    } catch (error) {
        console.error('获取领养反馈详情错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取领养反馈详情失败'
        });
    }
});

app.put('/api/adoption-feedbacks/:id/review', authenticateToken, async (req, res) => {
    try {
        const { status, review_comment } = req.body;

        const pool = require('./config/database');

        // 检查权限：需要管理员或队长权限
        const canReview = await checkUserPermission(req.userId, ['admin', 'team_leader']);

        if (!canReview) {
            return res.status(403).json({
                code: 403,
                message: '需要管理员或队长权限'
            });
        }

        const [result] = await pool.execute(
            `UPDATE adoption_feedbacks 
             SET status = ?, review_comment = ?, 
                 reviewed_by = ?
             WHERE id = ?`,
            [
                status || 'reviewed',
                review_comment || null,
                req.userId,
                req.params.id
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                code: 404,
                message: '领养反馈不存在'
            });
        }

        res.json({
            code: 200,
            message: '审核成功'
        });
    } catch (error) {
        console.error('审核领养反馈错误:', error);
        res.status(500).json({
            code: 500,
            message: '审核失败'
        });
    }
});

// 爱猫小队队员功能路由
app.use('/member', async (req, res, next) => {
    // 验证队员权限的中间件
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
        return res.status(401).json({ code: 401, message: '未授权' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const allowedRoles = ['team_member', 'team_leader', 'admin'];

        if (!allowedRoles.includes(decoded.role)) {
            return res.status(403).json({ code: 403, message: '权限不足' });
        }

        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ code: 401, message: 'Token无效' });
    }
});

// 队员工作台数据
app.get('/member/dashboard', async (req, res) => {
    try {
        const userId = req.user.id;
        // 获取数据库连接池
        const pool = require('./config/database');

        // 获取待处理救助申请数量
        const pendingRescue = await pool.query(
            'SELECT COUNT(*) as count FROM rescue_applications WHERE status = ?',
            ['pending']
        );

        // 获取我的任务数量
        const myTasks = await pool.query(
            'SELECT COUNT(*) as count FROM tasks WHERE assigned_to = ? AND status IN (?, ?)',
            [userId, 'pending', 'in_progress']
        );

        // 获取今日动态数量
        const today = new Date().toISOString().split('T')[0];
        const todayPosts = await pool.query(
            'SELECT COUNT(*) as count FROM posts WHERE DATE(created_at) = ?',
            [today]
        );

        // 获取待处理领养申请数量
        const pendingAdoption = await pool.query(
            'SELECT COUNT(*) as count FROM adoption_applications WHERE status = ?',
            ['pending']
        );

        // 获取我负责的救助任务
        const myRescueTasks = await pool.query(
            `SELECT ra.*, u.real_name as reporter_name, u.phone as reporter_phone 
             FROM rescue_applications ra
             LEFT JOIN users u ON ra.user_id = u.id
             WHERE ra.assigned_to = ? AND ra.status IN (?, ?)
             ORDER BY ra.created_at DESC
             LIMIT 5`,
            [userId, 'assigned', 'processing']
        );

        res.json({
            code: 200,
            message: '获取工作台数据成功',
            data: {
                pending_rescue_tasks: pendingRescue[0].count,
                my_tasks: myTasks[0].count,
                today_posts: todayPosts[0].count,
                pending_adoption: pendingAdoption[0].count,
                my_rescue_tasks: myRescueTasks
            }
        });
    } catch (error) {
        console.error('获取工作台数据失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 救助任务相关路由

// 获取救助任务列表
app.get('/member/rescue-tasks', async (req, res) => {
    try {
        const { status, urgency_level, assigned_to, limit = 50, offset = 0 } = req.query;
        const userId = req.user.id;

        let query = `SELECT ra.*, u.username, u.real_name, u.phone as reporter_phone 
                     FROM rescue_applications ra 
                     LEFT JOIN users u ON ra.user_id = u.id 
                     WHERE 1=1 `;
        const params = [];

        if (status) {
            query += 'AND ra.status = ? ';
            params.push(status);
        }

        if (urgency_level) {
            query += 'AND ra.urgency_level = ? ';
            params.push(urgency_level);
        }

        if (assigned_to) {
            query += 'AND ra.assigned_to = ? ';
            params.push(assigned_to === 'me' ? userId : assigned_to);
        }

        query += 'ORDER BY ra.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const tasks = await pool.query(query, params);

        res.json({
            code: 200,
            message: '获取救助任务成功',
            data: {
                list: tasks,
                total: tasks.length
            }
        });
    } catch (error) {
        console.error('获取救助任务失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 获取单个救助任务详情
app.get('/member/rescue-tasks/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const tasks = await pool.query(
            `SELECT ra.*, u.username, u.real_name, u.phone, u.email,
                    a.username as assigned_username, a.real_name as assigned_real_name
             FROM rescue_applications ra 
             LEFT JOIN users u ON ra.user_id = u.id
             LEFT JOIN users a ON ra.assigned_to = a.id
             WHERE ra.id = ?`,
            [id]
        );

        if (tasks.length === 0) {
            return res.status(404).json({ code: 404, message: '任务不存在' });
        }

        const task = tasks[0];

        res.json({
            code: 200,
            message: '获取任务详情成功',
            data: task
        });
    } catch (error) {
        console.error('获取任务详情失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 接收救助任务
app.put('/member/rescue-tasks/:id/accept', async (req, res) => {
    try {
        const { id } = req.params;
        const { estimated_completion, notes } = req.body;
        const userId = req.user.id;

        // 检查任务是否存在且状态为待处理或处理中
        const tasks = await pool.query(
            'SELECT * FROM rescue_applications WHERE id = ? AND status IN (?, ?)',
            [id, 'pending', 'processing']
        );

        if (tasks.length === 0) {
            return res.status(404).json({ code: 404, message: '任务不存在或不可接收' });
        }

        // 更新任务状态
        await pool.query(
            `UPDATE rescue_applications SET 
                status = 'assigned',
                assigned_to = ?,
                feedback = CONCAT(IFNULL(feedback, ''), '\\n接收备注：', ?),
                updated_at = NOW()
             WHERE id = ?`,
            [userId, notes || '', id]
        );

        // 创建任务记录
        await pool.query(
            `INSERT INTO tasks 
                (title, description, assigned_by, assigned_to, rescue_id, task_type, priority, status, due_date)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                `救助任务：#${id}`,
                `救助 ${tasks[0].cat_name || '猫咪'}`,
                req.user.id,
                userId,
                id,
                'rescue',
                tasks[0].urgency_level || 'medium',
                'in_progress',
                estimated_completion || new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
            ]
        );

        // 记录系统日志
        await pool.query(
            'INSERT INTO system_logs (user_id, action_type, module, description) VALUES (?, ?, ?, ?)',
            [userId, 'update', 'rescue_task', `接收救助任务 #${id}`]
        );

        res.json({
            code: 200,
            message: '任务接收成功'
        });
    } catch (error) {
        console.error('接收任务失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 更新任务进度
app.post('/member/rescue-tasks/:id/progress', async (req, res) => {
    try {
        const { id } = req.params;
        const { status, feedback, cat_id } = req.body;
        const userId = req.user.id;

        // 检查任务是否存在且属于当前用户
        const tasks = await pool.query(
            'SELECT * FROM rescue_applications WHERE id = ? AND assigned_to = ?',
            [id, userId]
        );

        if (tasks.length === 0) {
            return res.status(403).json({ code: 403, message: '无权更新此任务' });
        }

        // 更新任务状态
        await pool.query(
            `UPDATE rescue_applications SET 
                status = ?,
                feedback = CONCAT(IFNULL(feedback, ''), '\\n进度更新：', ?),
                updated_at = NOW()
             WHERE id = ?`,
            [status, feedback || '', id]
        );

        // 更新关联的任务记录
        await pool.query(
            `UPDATE tasks SET 
                status = ?,
                feedback = CONCAT(IFNULL(feedback, ''), '\\n进度更新：', ?),
                updated_at = NOW()
             WHERE rescue_id = ?`,
            [status, feedback || '', id]
        );

        // 如果有提供猫咪ID，关联到猫咪
        if (cat_id) {
            await pool.query(
                'UPDATE cats SET rescue_status = ?, updated_at = NOW() WHERE id = ?',
                [status === 'completed' ? 'rescued' : 'rescuing', cat_id]
            );
        } else if (status === 'completed' && tasks[0].cat_description) {
            // 如果是新猫咪，创建猫咪记录
            const task = tasks[0];
            const [catResult] = await pool.query(
                `INSERT INTO cats 
                    (name, gender, age, color, health_status, location, description, 
                     rescue_status, created_by, updated_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    task.cat_name || `救助猫咪_${new Date().getTime()}`,
                    'unknown',
                    '未知',
                    task.cat_description.includes('橘色') ? '橘色' :
                        task.cat_description.includes('三花') ? '三花' : '未知',
                    task.situation?.includes('受伤') ? 'ill' : 'unknown',
                    task.location,
                    `由救助任务 #${id} 创建\n${task.cat_description}\n${feedback || ''}`,
                    'rescued',
                    userId,
                    userId
                ]
            );
        }

        // 记录系统日志
        await pool.query(
            'INSERT INTO system_logs (user_id, action_type, module, description) VALUES (?, ?, ?, ?)',
            [userId, 'update', 'rescue_task', `更新救助任务 #${id} 进度为 ${status}`]
        );

        res.json({
            code: 200,
            message: '进度更新成功'
        });
    } catch (error) {
        console.error('更新进度失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 提交救助报告
app.post('/member/rescue-reports', async (req, res) => {
    try {
        const { task_id, result, cat_id, details, next_steps } = req.body;
        const userId = req.user.id;

        if (!task_id || !details) {
            return res.status(400).json({ code: 400, message: '缺少必填参数' });
        }

        // 检查任务是否存在且属于当前用户
        const tasks = await pool.query(
            'SELECT * FROM rescue_applications WHERE id = ? AND assigned_to = ?',
            [task_id, userId]
        );

        if (tasks.length === 0) {
            return res.status(403).json({ code: 403, message: '无权提交此任务的报告' });
        }

        // 更新救助申请
        await pool.query(
            `UPDATE rescue_applications SET 
                status = 'completed',
                feedback = CONCAT(IFNULL(feedback, ''), '\\n完成报告：', ?),
                updated_at = NOW()
             WHERE id = ?`,
            [details, task_id]
        );

        // 更新任务状态
        await pool.query(
            `UPDATE tasks SET 
                status = 'completed',
                feedback = CONCAT(IFNULL(feedback, ''), '\\n完成报告：', ?),
                completed_at = NOW(),
                updated_at = NOW()
             WHERE rescue_id = ?`,
            [details, task_id]
        );

        // 如果有猫咪ID，更新猫咪状态
        if (cat_id) {
            await pool.query(
                'UPDATE cats SET rescue_status = ?, updated_at = NOW() WHERE id = ?',
                ['rescued', cat_id]
            );
        }

        // 记录系统日志
        await pool.query(
            'INSERT INTO system_logs (user_id, action_type, module, description) VALUES (?, ?, ?, ?)',
            [userId, 'create', 'rescue_report', `提交救助报告 #${task_id}`]
        );

        res.json({
            code: 200,
            message: '救助报告提交成功'
        });
    } catch (error) {
        console.error('提交救助报告失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 猫咪管理相关路由

// 获取猫咪列表（队员专用，包含更多编辑权限）
app.get('/member/cats', async (req, res) => {
    try {
        const { current_status, health_status, rescue_status, search, limit = 100, offset = 0 } = req.query;

        let query = 'SELECT * FROM cats WHERE 1=1 ';
        const params = [];

        if (current_status) {
            query += 'AND current_status = ? ';
            params.push(current_status);
        }

        if (health_status) {
            query += 'AND health_status = ? ';
            params.push(health_status);
        }

        if (rescue_status) {
            query += 'AND rescue_status = ? ';
            params.push(rescue_status);
        }

        if (search) {
            query += 'AND (name LIKE ? OR color LIKE ? OR location LIKE ? OR description LIKE ?) ';
            const searchTerm = `%${search}%`;
            params.push(searchTerm, searchTerm, searchTerm, searchTerm);
        }

        query += 'ORDER BY created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const cats = await pool.query(query, params);

        res.json({
            code: 200,
            message: '获取猫咪列表成功',
            data: {
                list: cats,
                total: cats.length
            }
        });
    } catch (error) {
        console.error('获取猫咪列表失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 新增猫咪信息
app.post('/member/cats', async (req, res) => {
    try {
        const {
            name, gender, age, color, health_status, personality,
            sterilization_status, vaccination_status, location, description
        } = req.body;
        const userId = req.user.id;

        if (!name) {
            return res.status(400).json({ code: 400, message: '猫咪名称不能为空' });
        }

        const [result] = await pool.query(
            `INSERT INTO cats 
                (name, gender, age, color, health_status, personality,
                 sterilization_status, vaccination_status, location, description,
                 current_status, adoption_status, rescue_status, created_by, updated_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'in_campus', 'not_available', 'rescued', ?, ?)`,
            [
                name, gender || 'unknown', age, color, health_status || 'unknown', personality,
                sterilization_status || 'unknown', vaccination_status || 'unknown', location, description,
                userId, userId
            ]
        );

        // 记录系统日志
        await pool.query(
            'INSERT INTO system_logs (user_id, action_type, module, description) VALUES (?, ?, ?, ?)',
            [userId, 'create', 'cat', `新增猫咪: ${name}`]
        );

        res.json({
            code: 200,
            message: '新增猫咪成功',
            data: {
                id: result.insertId
            }
        });
    } catch (error) {
        console.error('新增猫咪失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 更新猫咪信息
app.put('/member/cats/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const {
            name, gender, age, color, health_status, personality,
            sterilization_status, vaccination_status, location,
            current_status, description, adoption_status, rescue_status
        } = req.body;
        const userId = req.user.id;

        if (!name) {
            return res.status(400).json({ code: 400, message: '猫咪名称不能为空' });
        }

        // 检查猫咪是否存在
        const cats = await pool.query('SELECT * FROM cats WHERE id = ?', [id]);
        if (cats.length === 0) {
            return res.status(404).json({ code: 404, message: '猫咪不存在' });
        }

        await pool.query(
            `UPDATE cats SET 
                name = ?, gender = ?, age = ?, color = ?, health_status = ?, personality = ?,
                sterilization_status = ?, vaccination_status = ?, location = ?, 
                current_status = ?, description = ?, adoption_status = ?, rescue_status = ?,
                updated_by = ?, updated_at = NOW()
             WHERE id = ?`,
            [
                name, gender || 'unknown', age, color, health_status || 'unknown', personality,
                sterilization_status || 'unknown', vaccination_status || 'unknown', location,
                current_status || 'in_campus', description, adoption_status || 'not_available',
                rescue_status || 'rescued',
                userId, id
            ]
        );

        // 记录系统日志
        await pool.query(
            'INSERT INTO system_logs (user_id, action_type, module, description) VALUES (?, ?, ?, ?)',
            [userId, 'update', 'cat', `更新猫咪 #${id}: ${name}`]
        );

        res.json({
            code: 200,
            message: '更新猫咪信息成功'
        });
    } catch (error) {
        console.error('更新猫咪失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});


// 领养跟踪相关路由

// 获取领养反馈列表
app.get('/member/adoption-feedbacks', async (req, res) => {
    try {
        const { status, limit = 50, offset = 0 } = req.query;

        let query = `SELECT af.*, 
                            aa.id as adoption_id, aa.user_id as adopter_id,
                            u.real_name as adopter_name, u.phone as adopter_phone,
                            c.id as cat_id, c.name as cat_name
                     FROM adoption_feedbacks af
                     LEFT JOIN adoption_applications aa ON af.adoption_id = aa.id
                     LEFT JOIN users u ON aa.user_id = u.id
                     LEFT JOIN cats c ON aa.cat_id = c.id
                     WHERE 1=1 `;
        const params = [];

        if (status) {
            if (status === 'overdue') {
                // 超期未交的反馈（领养超过1个月但无反馈）
                const oneMonthAgo = new Date();
                oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

                query = `SELECT 
                            NULL as id, 
                            aa.id as adoption_id, 
                            aa.user_id as adopter_id,
                            u.real_name as adopter_name, u.phone as adopter_phone,
                            c.id as cat_id, c.name as cat_name,
                            'overdue' as status,
                            CONCAT('领养已超过1个月，未提交反馈。领养日期：', 
                                   DATE_FORMAT(aa.created_at, '%Y-%m-%d')) as description
                         FROM adoption_applications aa
                         LEFT JOIN users u ON aa.user_id = u.id
                         LEFT JOIN cats c ON aa.cat_id = c.id
                         LEFT JOIN adoption_feedbacks af ON aa.id = af.adoption_id
                         WHERE aa.status = 'approved' 
                           AND aa.created_at < ?
                           AND af.id IS NULL
                         ORDER BY aa.created_at ASC
                         LIMIT ? OFFSET ?`;

                params.push(oneMonthAgo.toISOString().split('T')[0], parseInt(limit), parseInt(offset));
            } else {
                query += 'AND af.status = ? ';
                params.push(status);

                query += 'ORDER BY af.submitted_at DESC LIMIT ? OFFSET ?';
                params.push(parseInt(limit), parseInt(offset));
            }
        } else {
            query += 'ORDER BY COALESCE(af.submitted_at, aa.created_at) DESC LIMIT ? OFFSET ?';
            params.push(parseInt(limit), parseInt(offset));
        }

        const feedbacks = await pool.query(query, params);

        res.json({
            code: 200,
            message: '获取领养反馈成功',
            data: {
                list: feedbacks,
                total: feedbacks.length
            }
        });
    } catch (error) {
        console.error('获取领养反馈失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 提醒领养人
app.post('/member/reminders', async (req, res) => {
    try {
        const { user_id, message, type } = req.body;
        const userId = req.user.id;

        if (!user_id || !message) {
            return res.status(400).json({ code: 400, message: '缺少必填参数' });
        }

        // 检查用户是否存在
        const users = await pool.query('SELECT * FROM users WHERE id = ?', [user_id]);
        if (users.length === 0) {
            return res.status(404).json({ code: 404, message: '用户不存在' });
        }

        // 创建系统通知
        await pool.query(
            `INSERT INTO notifications 
                (title, content, type, target_role, is_urgent, created_by)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                type === 'feedback_reminder' ? '领养反馈提醒' : '系统提醒',
                message,
                'reminder',
                'student',
                false,
                userId
            ]
        );

        // 获取刚创建的通知ID
        const [notification] = await pool.query(
            'SELECT id FROM notifications WHERE created_by = ? ORDER BY id DESC LIMIT 1',
            [userId]
        );

        if (notification) {
            // 创建用户通知
            await pool.query(
                'INSERT INTO user_notifications (user_id, notification_id, is_read) VALUES (?, ?, ?)',
                [user_id, notification.id, false]
            );
        }

        // 记录系统日志
        await pool.query(
            'INSERT INTO system_logs (user_id, action_type, module, description) VALUES (?, ?, ?, ?)',
            [userId, 'create', 'reminder', `发送提醒给用户 #${user_id}`]
        );

        res.json({
            code: 200,
            message: '提醒发送成功'
        });
    } catch (error) {
        console.error('发送提醒失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 系统异常提醒相关路由

// 获取异常提醒列表（基于现有数据生成）
app.get('/member/alerts', async (req, res) => {
    try {
        const { status, type, priority, limit = 50, offset = 0 } = req.query;

        // 这里我们基于现有数据动态生成异常提醒
        const alerts = [];

        // 1. 检查超期未交的领养反馈
        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

        const overdueFeedbacks = await pool.query(
            `SELECT aa.id, u.real_name, c.name as cat_name, aa.created_at
             FROM adoption_applications aa
             LEFT JOIN users u ON aa.user_id = u.id
             LEFT JOIN cats c ON aa.cat_id = c.id
             LEFT JOIN adoption_feedbacks af ON aa.id = af.adoption_id
             WHERE aa.status = 'approved' 
               AND aa.created_at < ?
               AND af.id IS NULL`,
            [oneMonthAgo.toISOString().split('T')[0]]
        );

        for (const feedback of overdueFeedbacks) {
            const monthsOverdue = Math.floor(
                (new Date() - new Date(feedback.created_at)) / (1000 * 60 * 60 * 24 * 30)
            );

            const priority = monthsOverdue >= 3 ? 'high' : monthsOverdue >= 2 ? 'medium' : 'low';

            alerts.push({
                id: `alert_feedback_${feedback.id}_${Date.now()}`,
                type: 'feedback_overdue',
                priority: priority,
                title: '领养反馈超期',
                description: `领养人 ${feedback.real_name} 已 ${monthsOverdue} 个月未提交领养反馈`,
                related_content: `猫咪：${feedback.cat_name}，领养ID：${feedback.id}`,
                related_id: feedback.id,
                related_type: 'adoption',
                status: 'pending',
                handler: null,
                resolution: null,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            });
        }

        // 2. 检查超期未处理的救助任务
        const overdueRescues = await pool.query(
            `SELECT ra.id, ra.cat_description, ra.urgency_level, ra.created_at, 
                    u.real_name as assignee_name
             FROM rescue_applications ra
             LEFT JOIN users u ON ra.assigned_to = u.id
             WHERE ra.status IN ('assigned', 'processing')
               AND ra.created_at < DATE_SUB(NOW(), INTERVAL 3 DAY)`,
            []
        );

        for (const rescue of overdueRescues) {
            const daysOverdue = Math.floor(
                (new Date() - new Date(rescue.created_at)) / (1000 * 60 * 60 * 24)
            );

            const priority = daysOverdue >= 7 ? 'high' : daysOverdue >= 3 ? 'medium' : 'low';

            alerts.push({
                id: `alert_rescue_${rescue.id}_${Date.now()}`,
                type: 'rescue_overdue',
                priority: priority,
                title: '救助任务超期',
                description: `救助任务 #${rescue.id} 已超期 ${daysOverdue} 天，负责人：${rescue.assignee_name}`,
                related_content: `任务描述：${rescue.cat_description?.substring(0, 50)}...`,
                related_id: rescue.id,
                related_type: 'rescue_task',
                status: 'pending',
                handler: null,
                resolution: null,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            });
        }

        // 3. 检查健康状况为生病的猫咪
        const sickCats = await pool.query(
            `SELECT id, name, health_status, location 
             FROM cats 
             WHERE health_status IN ('ill', 'recovering') 
               AND current_status = 'in_campus'`,
            []
        );

        for (const cat of sickCats) {
            alerts.push({
                id: `alert_health_${cat.id}_${Date.now()}`,
                type: 'health_issue',
                priority: 'high',
                title: '猫咪健康问题',
                description: `猫咪 ${cat.name} 健康状况为${cat.health_status === 'ill' ? '生病' : '康复中'}，需要关注`,
                related_content: `位置：${cat.location}`,
                related_id: cat.id,
                related_type: 'cat',
                status: 'pending',
                handler: null,
                resolution: null,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            });
        }

        // 根据筛选条件过滤
        let filteredAlerts = alerts;
        if (status) {
            filteredAlerts = filteredAlerts.filter(alert => alert.status === status);
        }
        if (type) {
            filteredAlerts = filteredAlerts.filter(alert => alert.type === type);
        }
        if (priority) {
            filteredAlerts = filteredAlerts.filter(alert => alert.priority === priority);
        }

        // 分页
        const paginatedAlerts = filteredAlerts.slice(offset, offset + parseInt(limit));

        res.json({
            code: 200,
            message: '获取异常提醒成功',
            data: {
                list: paginatedAlerts,
                total: filteredAlerts.length
            }
        });
    } catch (error) {
        console.error('获取异常提醒失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 处理异常提醒
app.put('/member/alerts/:id/handle', async (req, res) => {
    try {
        const { id } = req.params;
        const { status, resolution, handled_action } = req.body;
        const userId = req.user.id;

        // 这里由于没有实际的system_alerts表，我们只是在业务逻辑上处理
        // 在实际应用中，应该更新数据库记录

        // 记录系统日志
        await pool.query(
            'INSERT INTO system_logs (user_id, action_type, module, description) VALUES (?, ?, ?, ?)',
            [userId, 'update', 'alert', `处理异常提醒 ${id}`]
        );

        res.json({
            code: 200,
            message: '处理异常成功'
        });
    } catch (error) {
        console.error('处理异常失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 扫描并生成异常提醒
app.post('/member/alerts/scan', async (req, res) => {
    try {
        const userId = req.user.id;

        // 这个路由会触发异常扫描，但数据是动态生成的
        // 在实际应用中，应该将结果存储到数据库

        await pool.query(
            'INSERT INTO system_logs (user_id, action_type, module, description) VALUES (?, ?, ?, ?)',
            [userId, 'system', 'alert', `执行异常扫描`]
        );

        res.json({
            code: 200,
            message: '异常扫描完成',
            data: {
                message: '异常扫描完成，请刷新页面查看最新异常'
            }
        });
    } catch (error) {
        console.error('扫描异常失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 获取我的任务概览
app.get('/member/my-tasks/overview', async (req, res) => {
    try {
        const userId = req.user.id;

        // 获取各种状态的任务数量
        const taskCounts = await pool.query(
            `SELECT 
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
                SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
                COUNT(*) as total
             FROM tasks 
             WHERE assigned_to = ?`,
            [userId]
        );

        // 获取最近的救助任务
        const recentRescueTasks = await pool.query(
            `SELECT ra.*, u.username, u.real_name 
             FROM rescue_applications ra
             LEFT JOIN users u ON ra.user_id = u.id
             WHERE ra.assigned_to = ?
             ORDER BY ra.created_at DESC
             LIMIT 5`,
            [userId]
        );

        res.json({
            code: 200,
            message: '获取任务概览成功',
            data: {
                counts: taskCounts[0],
                recent_rescue_tasks: recentRescueTasks
            }
        });
    } catch (error) {
        console.error('获取任务概览失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 获取我的任务列表
app.get('/member/my-tasks', async (req, res) => {
    try {
        const userId = req.user.id;
        const { status, limit = 20, offset = 0 } = req.query;

        let query = `SELECT t.*, 
                            u.real_name as assigner_name,
                            c.name as cat_name,
                            ra.cat_description as rescue_description
                     FROM tasks t
                     LEFT JOIN users u ON t.assigned_by = u.id
                     LEFT JOIN cats c ON t.cat_id = c.id
                     LEFT JOIN rescue_applications ra ON t.rescue_id = ra.id
                     WHERE t.assigned_to = ? `;
        const params = [userId];

        if (status) {
            query += 'AND t.status = ? ';
            params.push(status);
        }

        query += 'ORDER BY t.due_date ASC, t.priority DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const tasks = await pool.query(query, params);

        res.json({
            code: 200,
            message: '获取任务列表成功',
            data: {
                list: tasks,
                total: tasks.length
            }
        });
    } catch (error) {
        console.error('获取任务列表失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 队员统计信息
app.get('/member/stats', async (req, res) => {
    try {
        const userId = req.user.id;
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        // 本月救助任务统计
        const monthlyRescues = await pool.query(
            `SELECT 
                COUNT(*) as total_rescues,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_rescues
             FROM rescue_applications 
             WHERE assigned_to = ? 
               AND created_at >= ?`,
            [userId, thirtyDaysAgo.toISOString().split('T')[0]]
        );

        // 新增猫咪统计
        const monthlyCats = await pool.query(
            'SELECT COUNT(*) as new_cats FROM cats WHERE created_by = ? AND created_at >= ?',
            [userId, thirtyDaysAgo.toISOString().split('T')[0]]
        );

        // 任务完成统计
        const monthlyTasks = await pool.query(
            `SELECT 
                COUNT(*) as total_tasks,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_tasks
             FROM tasks 
             WHERE assigned_to = ? 
               AND created_at >= ?`,
            [userId, thirtyDaysAgo.toISOString().split('T')[0]]
        );

        res.json({
            code: 200,
            message: '获取统计信息成功',
            data: {
                monthly_rescues: monthlyRescues[0] || { total_rescues: 0, completed_rescues: 0 },
                monthly_cats: monthlyCats[0] || { new_cats: 0 },
                monthly_tasks: monthlyTasks[0] || { total_tasks: 0, completed_tasks: 0 }
            }
        });
    } catch (error) {
        console.error('获取统计信息失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 队员个人信息更新
app.put('/member/profile', async (req, res) => {
    try {
        const userId = req.user.id;
        const { phone, email, department, bio } = req.body;

        const updateFields = [];
        const params = [];

        if (phone !== undefined) {
            updateFields.push('phone = ?');
            params.push(phone);
        }

        if (email !== undefined) {
            updateFields.push('email = ?');
            params.push(email);
        }

        if (department !== undefined) {
            updateFields.push('department = ?');
            params.push(department);
        }

        if (updateFields.length === 0) {
            return res.status(400).json({ code: 400, message: '没有要更新的字段' });
        }

        updateFields.push('updated_at = NOW()');
        params.push(userId);

        const query = `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`;

        await pool.query(query, params);

        res.json({
            code: 200,
            message: '个人信息更新成功'
        });
    } catch (error) {
        console.error('更新个人信息失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 获取队员通知
app.get('/member/notifications', async (req, res) => {
    try {
        const userId = req.user.id;
        const { unread_only = false, limit = 20, offset = 0 } = req.query;

        let query = `SELECT n.*, un.is_read, un.read_at
                     FROM notifications n
                     LEFT JOIN user_notifications un ON n.id = un.notification_id AND un.user_id = ?
                     WHERE (un.user_id = ? OR n.target_role IN (?, 'all'))
                     AND n.is_active = true `;
        const params = [userId, userId, req.user.role];

        if (unread_only === 'true') {
            query += 'AND (un.is_read = false OR un.is_read IS NULL) ';
        }

        query += 'ORDER BY n.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const notifications = await pool.query(query, params);

        // 标记为已读
        if (unread_only === 'true' && notifications.length > 0) {
            const notificationIds = notifications.map(n => n.id).filter(id => id);
            if (notificationIds.length > 0) {
                await pool.query(
                    'UPDATE user_notifications SET is_read = true, read_at = NOW() WHERE user_id = ? AND notification_id IN (?)',
                    [userId, notificationIds]
                );
            }
        }

        res.json({
            code: 200,
            message: '获取通知成功',
            data: {
                list: notifications,
                total: notifications.length
            }
        });
    } catch (error) {
        console.error('获取通知失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 队员登录页面路由（独立于认证中间件）
app.get('/login-member.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'login-member.html'));
});

// ============== 爱猫小队队员功能API路由 ==============

// 队员工作台数据
app.get('/api/member/dashboard', verifyMember, async (req, res) => {
    try {
        const userId = req.user.id;
        const pool = require('./config/database');

        console.log('获取队员工作台数据，用户ID:', userId);

        // 确保userId是有效的
        if (!userId) {
            return res.status(400).json({
                code: 400,
                message: '用户ID无效'
            });
        }

        // 获取待处理救助申请数量
        const [pendingRescue] = await pool.execute(
            'SELECT COUNT(*) as count FROM rescue_applications WHERE status = ?',
            ['pending']
        );

        // 获取我的任务数量
        const [myTasks] = await pool.execute(
            'SELECT COUNT(*) as count FROM tasks WHERE assigned_to = ? AND status IN (?, ?)',
            [userId, 'pending', 'in_progress']
        );

        // 获取今日动态数量
        const today = new Date().toISOString().split('T')[0];
        const [todayPosts] = await pool.execute(
            'SELECT COUNT(*) as count FROM posts WHERE DATE(created_at) = ? AND status = ?',
            [today, 'published']
        );

        // 获取待处理领养申请数量
        const [pendingAdoption] = await pool.execute(
            'SELECT COUNT(*) as count FROM adoption_applications WHERE status = ?',
            ['pending']
        );

        // 获取我的救助任务
        const [myRescueTasks] = await pool.execute(
            `SELECT ra.*, u.real_name as reporter_name, u.phone as reporter_phone 
             FROM rescue_applications ra
             LEFT JOIN users u ON ra.user_id = u.id
             WHERE ra.assigned_to = ? AND ra.status IN (?, ?, ?)
             ORDER BY ra.created_at DESC
             LIMIT 5`,
            [userId, 'assigned', 'processing', 'pending']
        );

        // 获取最新动态
        const [recentPosts] = await pool.execute(
            `SELECT p.*, u.real_name as author_name
             FROM posts p
             LEFT JOIN users u ON p.user_id = u.id
             WHERE p.status = 'published'
             ORDER BY p.created_at DESC
             LIMIT 5`
        );

        res.json({
            code: 200,
            message: '获取工作台数据成功',
            data: {
                pending_rescue_tasks: pendingRescue[0]?.count || 0,
                my_tasks: myTasks[0]?.count || 0,
                today_posts: todayPosts[0]?.count || 0,
                pending_adoption: pendingAdoption[0]?.count || 0,
                my_rescue_tasks: myRescueTasks,
                recent_posts: recentPosts
            }
        });
    } catch (error) {
        console.error('获取工作台数据失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 获取救助任务列表
app.get('/api/member/rescue-tasks', verifyMember, async (req, res) => {
    try {
        const { status, urgency_level, assigned_to, limit = 50, offset = 0 } = req.query;
        const userId = req.user.id;
        const pool = require('./config/database');

        let query = `SELECT ra.*, u.username, u.real_name, u.phone as reporter_phone 
                     FROM rescue_applications ra 
                     LEFT JOIN users u ON ra.user_id = u.id 
                     WHERE 1=1 `;
        const params = [];

        if (status) {
            query += 'AND ra.status = ? ';
            params.push(status);
        }

        if (urgency_level) {
            query += 'AND ra.urgency_level = ? ';
            params.push(urgency_level);
        }

        if (assigned_to === 'me') {
            query += 'AND ra.assigned_to = ? ';
            params.push(userId);
        } else if (assigned_to) {
            query += 'AND ra.assigned_to = ? ';
            params.push(assigned_to);
        }

        query += 'ORDER BY ra.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [tasks] = await pool.execute(query, params);

        res.json({
            code: 200,
            message: '获取救助任务成功',
            data: {
                list: tasks,
                total: tasks.length
            }
        });
    } catch (error) {
        console.error('获取救助任务失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});
// 接收救助任务
app.put('/api/member/rescue-tasks/:id/accept', verifyMember, async (req, res) => {
    try {
        const { id } = req.params;
        const { estimated_completion, notes } = req.body;
        const userId = req.user.id;

        // 检查任务是否存在且状态为待处理或处理中
        const [task] = await pool.query(
            'SELECT * FROM rescue_applications WHERE id = ? AND status IN (?, ?)',
            [id, 'pending', 'processing']
        );

        if (!task) {
            return res.status(404).json({ code: 404, message: '任务不存在或不可接收' });
        }

        // 更新任务状态
        await pool.query(
            `UPDATE rescue_applications SET 
                status = 'assigned',
                assigned_to = ?,
                feedback = CONCAT(IFNULL(feedback, ''), '\\n接收备注：', ?),
                updated_at = NOW()
             WHERE id = ?`,
            [userId, notes || '', id]
        );

        // 创建任务记录
        await pool.query(
            `INSERT INTO tasks 
                (title, description, assigned_by, assigned_to, rescue_id, task_type, priority, status, due_date)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                `救助任务：#${id} - ${task.cat_name || '猫咪'}`,
                task.cat_description || '救助猫咪',
                req.user.id,
                userId,
                id,
                'rescue',
                task.urgency_level || 'medium',
                'in_progress',
                estimated_completion || new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
            ]
        );

        res.json({
            code: 200,
            message: '任务接收成功'
        });
    } catch (error) {
        console.error('接收任务失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 更新任务进度
app.put('/api/member/rescue-tasks/:id/progress', verifyMember, async (req, res) => {
    try {
        const { id } = req.params;
        const { status, feedback } = req.body;
        const userId = req.user.id;

        // 检查任务是否存在且属于当前用户
        const [task] = await pool.query(
            'SELECT * FROM rescue_applications WHERE id = ? AND assigned_to = ?',
            [id, userId]
        );

        if (!task) {
            return res.status(403).json({ code: 403, message: '无权更新此任务' });
        }

        // 更新任务状态
        await pool.query(
            `UPDATE rescue_applications SET 
                status = ?,
                feedback = CONCAT(IFNULL(feedback, ''), '\\n进度更新：', ?),
                updated_at = NOW()
             WHERE id = ?`,
            [status, feedback || '', id]
        );

        // 更新关联的任务记录
        await pool.query(
            `UPDATE tasks SET 
                status = ?,
                feedback = CONCAT(IFNULL(feedback, ''), '\\n进度更新：', ?),
                updated_at = NOW()
             WHERE rescue_id = ?`,
            [status, feedback || '', id]
        );

        res.json({
            code: 200,
            message: '进度更新成功'
        });
    } catch (error) {
        console.error('更新进度失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 获取猫咪列表
app.get('/api/member/cats', verifyMember, async (req, res) => {
    try {
        const { current_status, health_status, rescue_status, search, limit = 100, offset = 0 } = req.query;
        const pool = require('./config/database');

        let query = 'SELECT * FROM cats WHERE 1=1 ';
        const params = [];

        if (current_status) {
            query += 'AND current_status = ? ';
            params.push(current_status);
        }

        if (health_status) {
            query += 'AND health_status = ? ';
            params.push(health_status);
        }

        if (rescue_status) {
            query += 'AND rescue_status = ? ';
            params.push(rescue_status);
        }

        if (search) {
            query += 'AND (name LIKE ? OR color LIKE ? OR location LIKE ? OR description LIKE ?) ';
            const searchTerm = `%${search}%`;
            params.push(searchTerm, searchTerm, searchTerm, searchTerm);
        }

        query += 'ORDER BY created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [cats] = await pool.execute(query, params);

        res.json({
            code: 200,
            message: '获取猫咪列表成功',
            data: {
                list: cats,
                total: cats.length
            }
        });
    } catch (error) {
        console.error('获取猫咪列表失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});
// 获取动态列表
app.get('/api/member/posts', verifyMember, async (req, res) => {
    try {
        const { status, date, limit = 50, offset = 0 } = req.query;
        const pool = require('./config/database');

        let query = `SELECT p.*, u.username, u.real_name, c.name as cat_name 
                     FROM posts p 
                     LEFT JOIN users u ON p.user_id = u.id
                     LEFT JOIN cats c ON p.cat_id = c.id
                     WHERE 1=1 `;
        const params = [];

        if (status) {
            query += 'AND p.status = ? ';
            params.push(status);
        }

        if (date) {
            query += 'AND DATE(p.created_at) = ? ';
            params.push(date);
        }

        query += 'ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [posts] = await pool.execute(query, params);

        res.json({
            code: 200,
            message: '获取动态列表成功',
            data: {
                list: posts,
                total: posts.length
            }
        });
    } catch (error) {
        console.error('获取动态列表失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});
// 隐藏动态
app.put('/api/member/posts/:id/hide', verifyMember, async (req, res) => {
    try {
        const { id } = req.params;
        const { hidden_reason } = req.body;
        const userId = req.user.id;

        // 检查动态是否存在
        const [post] = await pool.query('SELECT * FROM posts WHERE id = ?', [id]);
        if (!post) {
            return res.status(404).json({ code: 404, message: '动态不存在' });
        }

        await pool.query(
            `UPDATE posts SET 
                status = 'hidden',
                updated_at = NOW()
             WHERE id = ?`,
            [id]
        );

        res.json({
            code: 200,
            message: '动态隐藏成功'
        });
    } catch (error) {
        console.error('隐藏动态失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 获取领养反馈列表
app.get('/api/member/adoption-feedbacks', verifyMember, async (req, res) => {
    try {
        const { status, limit = 50, offset = 0 } = req.query;
        const pool = require('./config/database');  // 添加这行

        let query = `SELECT af.*, 
                            aa.id as adoption_id, aa.user_id as adopter_id,
                            u.real_name as adopter_name, u.phone as adopter_phone,
                            c.id as cat_id, c.name as cat_name
                     FROM adoption_feedbacks af
                     LEFT JOIN adoption_applications aa ON af.adoption_id = aa.id
                     LEFT JOIN users u ON aa.user_id = u.id
                     LEFT JOIN cats c ON aa.cat_id = c.id
                     WHERE 1=1 `;
        const params = [];

        if (status === 'overdue') {
            // 超期未交的反馈（领养超过1个月但无反馈）
            const oneMonthAgo = new Date();
            oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

            query = `SELECT 
                        NULL as id, 
                        aa.id as adoption_id, 
                        aa.user_id as adopter_id,
                        u.real_name as adopter_name, u.phone as adopter_phone,
                        c.id as cat_id, c.name as cat_name,
                        'overdue' as status,
                        CONCAT('领养已超过1个月，未提交反馈。领养日期：', 
                               DATE_FORMAT(aa.created_at, '%Y-%m-%d')) as description
                     FROM adoption_applications aa
                     LEFT JOIN users u ON aa.user_id = u.id
                     LEFT JOIN cats c ON aa.cat_id = c.id
                     LEFT JOIN adoption_feedbacks af ON aa.id = af.adoption_id
                     WHERE aa.status = 'approved' 
                       AND aa.created_at < ?
                       AND af.id IS NULL
                     ORDER BY aa.created_at ASC
                     LIMIT ? OFFSET ?`;

            params.push(oneMonthAgo.toISOString().split('T')[0], parseInt(limit), parseInt(offset));
        } else if (status) {
            query += 'AND af.status = ? ';
            params.push(status);

            query += 'ORDER BY af.submitted_at DESC LIMIT ? OFFSET ?';
            params.push(parseInt(limit), parseInt(offset));
        } else {
            query += 'ORDER BY COALESCE(af.submitted_at, aa.created_at) DESC LIMIT ? OFFSET ?';
            params.push(parseInt(limit), parseInt(offset));
        }

        const [feedbacks] = await pool.execute(query, params);  // 修改这行

        res.json({
            code: 200,
            message: '获取领养反馈成功',
            data: {
                list: feedbacks,
                total: feedbacks.length
            }
        });
    } catch (error) {
        console.error('获取领养反馈失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});
// 获取队员任务列表
app.get('/api/member/my-tasks', verifyMember, async (req, res) => {
    try {
        const userId = req.user.id;
        const { status, limit = 20, offset = 0 } = req.query;
        const pool = require('./config/database');

        let query = `SELECT t.*, 
                            u.real_name as assigner_name,
                            c.name as cat_name,
                            ra.cat_description as rescue_description
                     FROM tasks t
                     LEFT JOIN users u ON t.assigned_by = u.id
                     LEFT JOIN cats c ON t.cat_id = c.id
                     LEFT JOIN rescue_applications ra ON t.rescue_id = ra.id
                     WHERE t.assigned_to = ? `;
        const params = [userId];

        if (status) {
            query += 'AND t.status = ? ';
            params.push(status);
        }

        query += 'ORDER BY t.due_date ASC, t.priority DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [tasks] = await pool.execute(query, params);

        res.json({
            code: 200,
            message: '获取任务列表成功',
            data: {
                list: tasks,
                total: tasks.length
            }
        });
    } catch (error) {
        console.error('获取任务列表失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 获取队员通知
app.get('/api/member/notifications', verifyMember, async (req, res) => {
    try {
        const userId = req.user.id;
        const userRole = req.user.role;
        const { unread_only = false, limit = 20, offset = 0 } = req.query;
        const pool = require('./config/database');

        let query = `SELECT n.*, un.is_read, un.read_at
                     FROM notifications n
                     LEFT JOIN user_notifications un ON n.id = un.notification_id AND un.user_id = ?
                     WHERE (un.user_id = ? OR n.target_role IN (?, 'all'))
                     AND n.is_active = true `;
        const params = [userId, userId, userRole];

        if (unread_only === 'true' || unread_only === true) {
            query += 'AND (un.is_read = false OR un.is_read IS NULL) ';
        }

        query += 'ORDER BY n.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [notifications] = await pool.execute(query, params);

        res.json({
            code: 200,
            message: '获取通知成功',
            data: {
                list: notifications,
                total: notifications.length
            }
        });
    } catch (error) {
        console.error('获取通知失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});
// 队员个人信息更新
app.put('/api/member/profile', verifyMember, async (req, res) => {
    try {
        const userId = req.user.id;
        const { phone, email, department } = req.body;

        await pool.query(
            `UPDATE users SET 
                phone = ?,
                email = ?,
                department = ?,
                updated_at = NOW()
             WHERE id = ?`,
            [phone, email, department, userId]
        );

        res.json({
            code: 200,
            message: '个人信息更新成功'
        });
    } catch (error) {
        console.error('更新个人信息失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

app.post('/api/auth/member-login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ code: 400, message: '用户名和密码不能为空' });
        }

        const pool = require('./config/database');

        // 查询用户
        const [users] = await pool.execute(
            'SELECT * FROM users WHERE username = ? AND role IN (?, ?, ?)',
            [username, 'team_member', 'team_leader', 'admin']
        );

        if (users.length === 0) {
            return res.status(401).json({ code: 401, message: '用户名或密码错误' });
        }

        const user = users[0];

        // 验证密码（支持明文和bcrypt）
        let isValidPassword = false;

        // 检查是否是明文密码（测试用）
        if (password === '123456' && (user.password === '123456' || !user.password.includes('$2a$'))) {
            console.log('使用明文密码验证成功');
            isValidPassword = true;
        } else {
            // 尝试bcrypt验证
            const bcrypt = require('bcryptjs');
            isValidPassword = await bcrypt.compare(password, user.password);
        }

        if (!isValidPassword) {
            return res.status(401).json({ code: 401, message: '用户名或密码错误' });
        }

        // 检查用户状态
        if (user.status !== 'active') {
            return res.status(403).json({
                code: 403,
                message: `账号${user.status === 'inactive' ? '未激活' : '已封禁'}`
            });
        }

        // 生成JWT Token - 确保包含所有必要字段
        console.log('生成Token，使用密钥:', JWT_SECRET);

        const token = jwt.sign(
            {
                id: user.id,           // 重要：必须有id字段
                userId: user.id,       // 兼容性
                role: user.role,
                username: user.username,
                real_name: user.real_name
            },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        console.log(`队员 ${username} 登录成功，Token已生成，用户ID: ${user.id}`);

        // 更新最后登录时间
        await pool.execute(
            'UPDATE users SET updated_at = NOW() WHERE id = ?',
            [user.id]
        );

        res.json({
            code: 200,
            message: '登录成功',
            data: {
                token,
                user: {
                    id: user.id,
                    username: user.username,
                    real_name: user.real_name,
                    role: user.role,
                    department: user.department,
                    phone: user.phone,
                    email: user.email
                }
            }
        });

    } catch (error) {
        console.error('队员登录失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});
// 测试路由 - 用于调试
app.get('/api/member/test', verifyMember, async (req, res) => {
    res.json({
        code: 200,
        message: '队员API工作正常',
        data: {
            user: req.user,
            timestamp: new Date().toISOString()
        }
    });
});
// ==================== 队长工作台数据 ====================

router.get('/dashboard', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const userId = req.user.id;
        console.log('获取队长工作台数据，用户ID:', userId);

        // 获取待处理救助任务数量
        const [pendingRescue] = await pool.execute(
            'SELECT COUNT(*) as count FROM rescue_applications WHERE status = ?',
            ['pending']
        );

        // 获取待审核领养申请数量
        const [pendingAdoption] = await pool.execute(
            'SELECT COUNT(*) as count FROM adoption_applications WHERE status IN (?, ?)',
            ['pending', 'reviewing']
        );

        // 获取活跃队员数量
        const [activeMembers] = await pool.execute(
            'SELECT COUNT(*) as count FROM users WHERE role IN (?, ?) AND status = ?',
            ['team_member', 'team_leader', 'active']
        );

        // 获取待处理异常提醒数量
        const [pendingAlerts] = await pool.execute(
            `SELECT COUNT(*) as count FROM notifications n
             WHERE n.is_active = true AND n.is_urgent = true
             AND NOT EXISTS (
                 SELECT 1 FROM user_notifications un 
                 WHERE un.notification_id = n.id 
                 AND un.user_id = ? 
                 AND un.is_read = true
             )`,
            [userId]
        );

        // 获取最新救助任务
        const [recentRescueTasks] = await pool.execute(
            `SELECT ra.*, u.real_name as reporter_name, u.phone as reporter_phone 
             FROM rescue_applications ra
             LEFT JOIN users u ON ra.user_id = u.id
             WHERE ra.status IN (?, ?)
             ORDER BY ra.created_at DESC
             LIMIT 5`,
            ['pending', 'processing']
        );

        // 获取最新领养申请
        const [recentAdoptions] = await pool.execute(
            `SELECT aa.*, u.real_name as applicant_name, u.phone, u.email,
                    c.name as cat_name, c.color, c.health_status
             FROM adoption_applications aa
             LEFT JOIN users u ON aa.user_id = u.id
             LEFT JOIN cats c ON aa.cat_id = c.id
             WHERE aa.status IN (?, ?)
             ORDER BY aa.created_at DESC
             LIMIT 5`,
            ['pending', 'reviewing']
        );

        res.json({
            code: 200,
            message: '获取队长工作台数据成功',
            data: {
                pending_rescue_tasks: pendingRescue[0]?.count || 0,
                pending_adoption: pendingAdoption[0]?.count || 0,
                active_members: activeMembers[0]?.count || 0,
                pending_alerts: pendingAlerts[0]?.count || 0,
                recent_rescue_tasks: recentRescueTasks,
                recent_adoptions: recentAdoptions
            }
        });
    } catch (error) {
        console.error('获取队长工作台数据失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// ==================== 队员管理 ====================

// 获取队员列表
router.get('/members', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const { role, status, search, limit = 100, offset = 0 } = req.query;

        let query = `SELECT id, username, real_name, role, phone, email, 
                            department, student_id, status, avatar_url,
                            created_at, updated_at
                     FROM users 
                     WHERE role IN (?, ?) `;
        const params = ['team_member', 'team_leader'];

        if (role) {
            query += 'AND role = ? ';
            params.push(role);
        }

        if (status) {
            query += 'AND status = ? ';
            params.push(status);
        }

        if (search) {
            query += 'AND (username LIKE ? OR real_name LIKE ? OR phone LIKE ? OR email LIKE ?) ';
            const searchTerm = `%${search}%`;
            params.push(searchTerm, searchTerm, searchTerm, searchTerm);
        }

        query += 'ORDER BY created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [members] = await pool.execute(query, params);

        res.json({
            code: 200,
            message: '获取队员列表成功',
            data: {
                list: members,
                total: members.length
            }
        });
    } catch (error) {
        console.error('获取队员列表失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 添加新队员
router.post('/members', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const { username, password, real_name, role = 'team_member',
            phone, email, department, student_id } = req.body;

        if (!username || !password || !real_name) {
            return res.status(400).json({
                code: 400,
                message: '请填写必填项（用户名、密码、真实姓名）'
            });
        }

        // 检查用户名是否已存在
        const [existingUsers] = await pool.execute(
            'SELECT id FROM users WHERE username = ?',
            [username]
        );

        if (existingUsers.length > 0) {
            return res.status(400).json({
                code: 400,
                message: '用户名已存在'
            });
        }

        // 加密密码
        const hashedPassword = await bcrypt.hash(password, 10);

        // 插入新队员
        const [result] = await pool.execute(
            `INSERT INTO users (
                username, password, real_name, role, phone, email,
                department, student_id, status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', NOW(), NOW())`,
            [username, hashedPassword, real_name, role, phone, email, department, student_id]
        );

        // 返回新队员信息
        const [newMember] = await pool.execute(
            `SELECT id, username, real_name, role, phone, email,
                    department, student_id, status, created_at
             FROM users WHERE id = ?`,
            [result.insertId]
        );

        res.status(201).json({
            code: 200,
            message: '添加队员成功',
            data: newMember[0]
        });
    } catch (error) {
        console.error('添加队员失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 更新队员信息
router.put('/members/:id', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const memberId = req.params.id;
        const { real_name, role, phone, email, department, student_id, status } = req.body;

        // 检查队员是否存在且是队员/队长角色
        const [members] = await pool.execute(
            'SELECT id FROM users WHERE id = ? AND role IN (?, ?)',
            [memberId, 'team_member', 'team_leader']
        );

        if (members.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '队员不存在'
            });
        }

        // 构建更新语句
        const updateFields = [];
        const updateValues = [];

        if (real_name !== undefined) {
            updateFields.push('real_name = ?');
            updateValues.push(real_name);
        }
        if (role !== undefined) {
            updateFields.push('role = ?');
            updateValues.push(role);
        }
        if (phone !== undefined) {
            updateFields.push('phone = ?');
            updateValues.push(phone);
        }
        if (email !== undefined) {
            updateFields.push('email = ?');
            updateValues.push(email);
        }
        if (department !== undefined) {
            updateFields.push('department = ?');
            updateValues.push(department);
        }
        if (student_id !== undefined) {
            updateFields.push('student_id = ?');
            updateValues.push(student_id);
        }
        if (status !== undefined) {
            updateFields.push('status = ?');
            updateValues.push(status);
        }

        if (updateFields.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '没有要更新的字段'
            });
        }

        updateFields.push('updated_at = NOW()');
        updateValues.push(memberId);

        await pool.execute(
            `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        res.json({
            code: 200,
            message: '更新队员信息成功'
        });
    } catch (error) {
        console.error('更新队员信息失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 重置队员密码
router.put('/members/:id/reset-password', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const memberId = req.params.id;
        const { password } = req.body;

        if (!password) {
            return res.status(400).json({
                code: 400,
                message: '请提供新密码'
            });
        }

        // 检查队员是否存在
        const [members] = await pool.execute(
            'SELECT id FROM users WHERE id = ? AND role IN (?, ?)',
            [memberId, 'team_member', 'team_leader']
        );

        if (members.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '队员不存在'
            });
        }

        // 加密密码
        const hashedPassword = await bcrypt.hash(password, 10);

        await pool.execute(
            'UPDATE users SET password = ?, updated_at = NOW() WHERE id = ?',
            [hashedPassword, memberId]
        );

        res.json({
            code: 200,
            message: '重置密码成功'
        });
    } catch (error) {
        console.error('重置密码失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// ==================== 任务分配 ====================

// 获取任务列表
router.get('/tasks', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const { task_type, priority, status, assigned_to, limit = 100, offset = 0 } = req.query;

        let query = `SELECT t.*, 
                            u1.real_name as assigner_name,
                            u2.real_name as assignee_name,
                            c.name as cat_name,
                            ra.cat_description as rescue_description
                     FROM tasks t
                     LEFT JOIN users u1 ON t.assigned_by = u1.id
                     LEFT JOIN users u2 ON t.assigned_to = u2.id
                     LEFT JOIN cats c ON t.cat_id = c.id
                     LEFT JOIN rescue_applications ra ON t.rescue_id = ra.id
                     WHERE 1=1 `;
        const params = [];

        if (task_type) {
            query += 'AND t.task_type = ? ';
            params.push(task_type);
        }

        if (priority) {
            query += 'AND t.priority = ? ';
            params.push(priority);
        }

        if (status) {
            query += 'AND t.status = ? ';
            params.push(status);
        }

        if (assigned_to) {
            query += 'AND t.assigned_to = ? ';
            params.push(assigned_to);
        }

        query += 'ORDER BY t.due_date ASC, t.priority DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [tasks] = await pool.execute(query, params);

        res.json({
            code: 200,
            message: '获取任务列表成功',
            data: {
                list: tasks,
                total: tasks.length
            }
        });
    } catch (error) {
        console.error('获取任务列表失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 分配新任务
router.post('/tasks', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const { title, description, assigned_to, cat_id, rescue_id,
            task_type, priority, due_date } = req.body;
        const userId = req.user.id;

        if (!title || !assigned_to || !due_date) {
            return res.status(400).json({
                code: 400,
                message: '请填写必填项（任务标题、执行人、截止日期）'
            });
        }

        // 检查执行人是否存在
        const [assignee] = await pool.execute(
            'SELECT id FROM users WHERE id = ? AND role IN (?, ?)',
            [assigned_to, 'team_member', 'team_leader']
        );

        if (assignee.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '执行人不存在或不是队员'
            });
        }

        // 检查猫咪是否存在（如果提供了cat_id）
        if (cat_id) {
            const [cat] = await pool.execute(
                'SELECT id FROM cats WHERE id = ?',
                [cat_id]
            );
            if (cat.length === 0) {
                return res.status(400).json({
                    code: 400,
                    message: '猫咪不存在'
                });
            }
        }

        // 检查救助申请是否存在（如果提供了rescue_id）
        if (rescue_id) {
            const [rescue] = await pool.execute(
                'SELECT id FROM rescue_applications WHERE id = ?',
                [rescue_id]
            );
            if (rescue.length === 0) {
                return res.status(400).json({
                    code: 400,
                    message: '救助申请不存在'
                });
            }
        }

        const [result] = await pool.execute(
            `INSERT INTO tasks (
                title, description, assigned_by, assigned_to, cat_id, rescue_id,
                task_type, priority, status, due_date, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, NOW(), NOW())`,
            [title, description, userId, assigned_to, cat_id, rescue_id,
                task_type || 'other', priority || 'medium', due_date]
        );

        // 如果是救助任务，更新救助申请状态
        if (rescue_id) {
            await pool.execute(
                `UPDATE rescue_applications 
                 SET status = 'assigned', assigned_to = ?, updated_at = NOW()
                 WHERE id = ?`,
                [assigned_to, rescue_id]
            );
        }

        res.status(201).json({
            code: 200,
            message: '分配任务成功',
            data: {
                id: result.insertId
            }
        });
    } catch (error) {
        console.error('分配任务失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// ==================== 猫咪管理 ====================

// 获取猫咪列表（队长权限可查看所有）
router.get('/cats', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const { current_status, health_status, adoption_status,
            rescue_status, search, limit = 100, offset = 0 } = req.query;

        let query = `SELECT c.*, 
                            u1.real_name as creator_name,
                            u2.real_name as updater_name
                     FROM cats c
                     LEFT JOIN users u1 ON c.created_by = u1.id
                     LEFT JOIN users u2 ON c.updated_by = u2.id
                     WHERE 1=1 `;
        const params = [];

        if (current_status) {
            query += 'AND c.current_status = ? ';
            params.push(current_status);
        }

        if (health_status) {
            query += 'AND c.health_status = ? ';
            params.push(health_status);
        }

        if (adoption_status) {
            query += 'AND c.adoption_status = ? ';
            params.push(adoption_status);
        }

        if (rescue_status) {
            query += 'AND c.rescue_status = ? ';
            params.push(rescue_status);
        }

        if (search) {
            query += 'AND (c.name LIKE ? OR c.color LIKE ? OR c.location LIKE ? OR c.description LIKE ?) ';
            const searchTerm = `%${search}%`;
            params.push(searchTerm, searchTerm, searchTerm, searchTerm);
        }

        query += 'ORDER BY c.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [cats] = await pool.execute(query, params);

        // 解析照片JSON
        cats.forEach(cat => {
            if (cat.photos) {
                try {
                    cat.photos = JSON.parse(cat.photos);
                } catch (e) {
                    cat.photos = [];
                }
            }
        });

        res.json({
            code: 200,
            message: '获取猫咪列表成功',
            data: {
                list: cats,
                total: cats.length
            }
        });
    } catch (error) {
        console.error('获取猫咪列表失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 创建猫咪
router.post('/cats', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const userId = req.user.id;
        const { name, gender = 'unknown', age, color, health_status = 'unknown',
            personality, sterilization_status = 'unknown', vaccination_status = 'unknown',
            location, current_status = 'in_campus', description, photos } = req.body;

        if (!name) {
            return res.status(400).json({
                code: 400,
                message: '请填写猫咪名称'
            });
        }

        // 处理照片
        let photosJson = null;
        if (photos) {
            if (Array.isArray(photos)) {
                photosJson = JSON.stringify(photos);
            } else if (typeof photos === 'string') {
                photosJson = photos;
            }
        }

        const [result] = await pool.execute(
            `INSERT INTO cats (
                name, gender, age, color, health_status, personality,
                sterilization_status, vaccination_status, location,
                current_status, description, photos, adoption_status, rescue_status,
                created_by, updated_by, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'not_available', 'need_rescue', 
                      ?, ?, NOW(), NOW())`,
            [name, gender, age, color, health_status, personality,
                sterilization_status, vaccination_status, location,
                current_status, description, photosJson,
                userId, userId]
        );

        res.status(201).json({
            code: 200,
            message: '创建猫咪成功',
            data: {
                id: result.insertId
            }
        });
    } catch (error) {
        console.error('创建猫咪失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 更新猫咪信息
router.put('/cats/:id', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const catId = req.params.id;
        const userId = req.user.id;
        const { name, gender, age, color, health_status, personality,
            sterilization_status, vaccination_status, location,
            current_status, description, photos, adoption_status, rescue_status } = req.body;

        // 检查猫咪是否存在
        const [cats] = await pool.execute(
            'SELECT id FROM cats WHERE id = ?',
            [catId]
        );

        if (cats.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '猫咪不存在'
            });
        }

        // 构建更新语句
        const updateFields = [];
        const updateValues = [];

        if (name !== undefined) {
            updateFields.push('name = ?');
            updateValues.push(name);
        }
        if (gender !== undefined) {
            updateFields.push('gender = ?');
            updateValues.push(gender);
        }
        if (age !== undefined) {
            updateFields.push('age = ?');
            updateValues.push(age);
        }
        if (color !== undefined) {
            updateFields.push('color = ?');
            updateValues.push(color);
        }
        if (health_status !== undefined) {
            updateFields.push('health_status = ?');
            updateValues.push(health_status);
        }
        if (personality !== undefined) {
            updateFields.push('personality = ?');
            updateValues.push(personality);
        }
        if (sterilization_status !== undefined) {
            updateFields.push('sterilization_status = ?');
            updateValues.push(sterilization_status);
        }
        if (vaccination_status !== undefined) {
            updateFields.push('vaccination_status = ?');
            updateValues.push(vaccination_status);
        }
        if (location !== undefined) {
            updateFields.push('location = ?');
            updateValues.push(location);
        }
        if (current_status !== undefined) {
            updateFields.push('current_status = ?');
            updateValues.push(current_status);
        }
        if (description !== undefined) {
            updateFields.push('description = ?');
            updateValues.push(description);
        }
        if (photos !== undefined) {
            let photosJson = null;
            if (Array.isArray(photos)) {
                photosJson = JSON.stringify(photos);
            } else if (typeof photos === 'string') {
                photosJson = photos;
            }
            updateFields.push('photos = ?');
            updateValues.push(photosJson);
        }
        if (adoption_status !== undefined) {
            updateFields.push('adoption_status = ?');
            updateValues.push(adoption_status);
        }
        if (rescue_status !== undefined) {
            updateFields.push('rescue_status = ?');
            updateValues.push(rescue_status);
        }

        if (updateFields.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '没有要更新的字段'
            });
        }

        updateFields.push('updated_by = ?', 'updated_at = NOW()');
        updateValues.push(userId, catId);

        await pool.execute(
            `UPDATE cats SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        res.json({
            code: 200,
            message: '更新猫咪信息成功'
        });
    } catch (error) {
        console.error('更新猫咪信息失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// ==================== 救助申请管理API（管理员/队长后台使用） ====================

// 获取救助申请列表（管理员/队长后台）
app.get('/api/rescue-applications', authenticateToken, async (req, res) => {
    try {
        console.log('========== [后台] 获取救助申请列表 ==========');
        console.log('📌 请求用户ID:', req.userId);
        console.log('📌 查询参数:', req.query);
        console.log('📌 JWT用户:', req.user);

        const pool = require('./config/database');

        // 检查用户是否存在
        const [users] = await pool.execute(
            'SELECT id, role, username, real_name FROM users WHERE id = ?',
            [req.userId]
        );

        console.log('🔍 用户查询结果:', users);

        if (users.length === 0) {
            console.log('❌ 用户不存在');
            return res.status(401).json({
                code: 401,
                message: '用户不存在'
            });
        }

        const userRole = users[0].role;
        console.log('🎭 用户角色:', userRole);

        // 构建查询条件
        let query = `SELECT ra.*, 
                            u.real_name as user_name,
                            u.phone as user_phone,
                            u2.real_name as assigned_to_name
                     FROM rescue_applications ra
                     LEFT JOIN users u ON ra.user_id = u.id
                     LEFT JOIN users u2 ON ra.assigned_to = u2.id
                     WHERE 1=1`;
        const params = [];

        console.log('📊 原始查询:', query);

        // 状态筛选
        if (req.query.status) {
            query += ' AND ra.status = ?';
            params.push(req.query.status);
            console.log('📊 添加状态筛选:', req.query.status);
        }

        // 紧急程度筛选
        if (req.query.urgency_level) {
            query += ' AND ra.urgency_level = ?';
            params.push(req.query.urgency_level);
            console.log('📊 添加紧急程度筛选:', req.query.urgency_level);
        }

        // 搜索筛选
        if (req.query.search) {
            query += ' AND (ra.cat_name LIKE ? OR ra.location LIKE ? OR u.real_name LIKE ?)';
            const searchTerm = `%${req.query.search}%`;
            params.push(searchTerm, searchTerm, searchTerm);
            console.log('📊 添加搜索筛选:', searchTerm);
        }

        // 如果是学生用户，只能看到自己的申请
        if (userRole === 'student') {
            query += ' AND ra.user_id = ?';
            params.push(req.userId);
            console.log('📊 学生只能看自己:', req.userId);
        }

        // 分页
        const page = parseInt(req.query.page) || 1;
        const pageSize = parseInt(req.query.pageSize) || 20;
        const offset = (page - 1) * pageSize;

        console.log('📊 分页参数: page=', page, 'pageSize=', pageSize, 'offset=', offset);

        // 获取总数
        let countQuery = `SELECT COUNT(*) as total FROM rescue_applications ra
                         LEFT JOIN users u ON ra.user_id = u.id
                         WHERE 1=1`;
        const countParams = [];

        if (req.query.status) {
            countQuery += ' AND ra.status = ?';
            countParams.push(req.query.status);
        }

        if (req.query.urgency_level) {
            countQuery += ' AND ra.urgency_level = ?';
            countParams.push(req.query.urgency_level);
        }

        if (req.query.search) {
            countQuery += ' AND (ra.cat_name LIKE ? OR ra.location LIKE ? OR u.real_name LIKE ?)';
            const searchTerm = `%${req.query.search}%`;
            countParams.push(searchTerm, searchTerm, searchTerm);
        }

        if (userRole === 'student') {
            countQuery += ' AND ra.user_id = ?';
            countParams.push(req.userId);
        }

        console.log('📊 总数查询:', countQuery);
        console.log('📊 总数参数:', countParams);

        try {
            const [countResult] = await pool.execute(countQuery, countParams);
            const total = countResult[0]?.total || 0;
            console.log('📊 查询总数成功:', total);
        } catch (countError) {
            console.error('❌ 总数查询失败:', countError);
            console.error('❌ SQL错误:', countError.sql);
            console.error('❌ 错误信息:', countError.message);
        }

        // 排序和分页
        query += ' ORDER BY ra.urgency_level DESC, ra.created_at DESC LIMIT ? OFFSET ?';
        params.push(pageSize, offset);

        console.log('📊 最终查询语句:', query);
        console.log('📊 查询参数:', params);

        let applications = [];
        try {
            const [rows] = await pool.execute(query, params);
            applications = rows;
            console.log('✅ 查询成功，获取到', applications.length, '条记录');
        } catch (queryError) {
            console.error('❌ 主查询失败:', queryError);
            console.error('❌ SQL错误:', queryError.sql);
            console.error('❌ 错误信息:', queryError.message);
            console.error('❌ 错误堆栈:', queryError.stack);

            // 尝试简化查询
            console.log('🔄 尝试简化查询...');
            const simpleQuery = `SELECT ra.* FROM rescue_applications ra WHERE 1=1 LIMIT ? OFFSET ?`;
            const simpleParams = [pageSize, offset];

            try {
                const [simpleRows] = await pool.execute(simpleQuery, simpleParams);
                applications = simpleRows;
                console.log('✅ 简化查询成功，获取到', applications.length, '条记录');
            } catch (simpleError) {
                console.error('❌ 简化查询也失败:', simpleError);
                throw simpleError;
            }
        }

        // 解析照片
        applications.forEach(app => {
            if (app.photos) {
                try {
                    app.photos = JSON.parse(app.photos);
                } catch (e) {
                    console.warn('照片解析失败:', e);
                    app.photos = [];
                }
            }

            // 确保user_name字段存在
            if (!app.user_name) {
                app.user_name = '匿名用户';
            }
        });

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: applications,
                total: applications.length, // 暂时使用列表长度
                page: page,
                pageSize: pageSize
            }
        });

    } catch (error) {
        console.error('❌ 获取救助申请列表错误:');
        console.error('❌ 错误信息:', error.message);
        console.error('❌ 错误堆栈:', error.stack);

        // 如果是数据库错误，显示更多信息
        if (error.code) {
            console.error('❌ 错误代码:', error.code);
        }
        if (error.sqlState) {
            console.error('❌ SQL状态:', error.sqlState);
        }
        if (error.sql) {
            console.error('❌ SQL语句:', error.sql);
        }

        res.status(500).json({
            code: 500,
            message: '获取救助申请列表失败',
            error: error.message,
            details: {
                code: error.code,
                sqlState: error.sqlState
            }
        });
    }
});
// 修复获取单个救助申请详情
app.get('/api/rescue-applications/:id', authenticateToken, async (req, res) => {
    try {
        const rescueId = req.params.id;
        const userId = req.userId;

        console.log('========== [修复版] 获取救助申请详情 ==========');
        console.log('📌 用户ID:', userId, '救助ID:', rescueId);
        console.log('📌 请求用户:', req.user);

        const pool = require('./config/database');

        // 检查用户是否存在
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            console.log('❌ 用户不存在');
            return res.status(401).json({
                code: 401,
                message: '用户不存在'
            });
        }

        const userRole = users[0].role;
        console.log('🎭 用户角色:', userRole);

        // 使用与列表查询相同的字段名
        let query = `SELECT ra.*, 
                            u.real_name as user_name,
                            u.phone as user_phone,
                            u2.real_name as assigned_to_name
                     FROM rescue_applications ra
                     LEFT JOIN users u ON ra.user_id = u.id
                     LEFT JOIN users u2 ON ra.assigned_to = u2.id
                     WHERE ra.id = ?`;

        let params = [rescueId];

        console.log('📊 执行查询:', query);
        console.log('📊 查询参数:', params);

        // 如果是学生用户，只能看到自己的申请
        if (userRole === 'student') {
            query += ' AND ra.user_id = ?';
            params.push(userId);
            console.log('📊 学生用户限制，添加参数:', userId);
        }

        const [applications] = await pool.execute(query, params);

        console.log('📊 查询结果数量:', applications.length);

        if (applications.length === 0) {
            console.log('❌ 未找到记录或无权访问');
            return res.status(404).json({
                code: 404,
                message: '救助申请不存在或无权访问'
            });
        }

        const application = applications[0];
        console.log('✅ 找到记录:', application.id);

        // 解析照片
        if (application.photos) {
            try {
                if (typeof application.photos === 'string') {
                    application.photos = JSON.parse(application.photos);
                }
                console.log('📸 照片解析成功，数量:', application.photos.length);
            } catch (e) {
                console.warn('📸 照片解析失败:', e.message);
                application.photos = [];
            }
        } else {
            application.photos = [];
        }

        // 确保user_name字段存在
        if (!application.user_name) {
            application.user_name = '匿名用户';
            console.log('👤 用户名为空，设置为匿名用户');
        }

        console.log('✅ 返回数据，状态码:', 200);

        res.json({
            code: 200,
            message: 'success',
            data: application
        });

    } catch (error) {
        console.error('❌ 获取救助申请详情错误:');
        console.error('❌ 错误信息:', error.message);
        console.error('❌ 错误堆栈:', error.stack);

        // 如果是数据库错误，显示更多信息
        if (error.code) {
            console.error('❌ 错误代码:', error.code);
        }
        if (error.sqlState) {
            console.error('❌ SQL状态:', error.sqlState);
        }
        if (error.sql) {
            console.error('❌ SQL语句:', error.sql);
        }

        res.status(500).json({
            code: 500,
            message: '获取救助申请详情失败',
            error: error.message,
            details: {
                code: error.code,
                sqlState: error.sqlState,
                rescueId: req.params.id,
                userId: req.userId
            }
        });
    }
});
// 更新救助申请API
app.put('/api/rescue-applications/:id', authenticateToken, async (req, res) => {
    try {
        const rescueId = req.params.id;
        const userId = req.userId;
        const updateData = req.body;

        console.log('更新救助申请:', rescueId, updateData);

        const pool = require('./config/database');

        // 检查权限
        const [user] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (user.length === 0) {
            return res.status(401).json({
                code: 401,
                message: '用户不存在'
            });
        }

        const userRole = user[0].role;

        // 只有队长和管理员可以分配任务
        if (updateData.assigned_to && userRole !== 'team_leader' && userRole !== 'admin') {
            return res.status(403).json({
                code: 403,
                message: '只有队长和管理员可以分配任务'
            });
        }

        // 构建更新字段
        const allowedFields = ['status', 'assigned_to', 'feedback', 'updated_at'];
        const updates = [];
        const values = [];

        Object.keys(updateData).forEach(key => {
            if (allowedFields.includes(key)) {
                updates.push(`${key} = ?`);
                values.push(updateData[key]);
            }
        });

        if (updates.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '没有有效的更新字段'
            });
        }

        // 添加updated_at时间戳
        updates.push('updated_at = NOW()');

        values.push(rescueId);

        const updateSql = `UPDATE rescue_applications SET ${updates.join(', ')} WHERE id = ?`;

        console.log('执行SQL:', updateSql);
        console.log('参数:', values);

        const [result] = await pool.execute(updateSql, values);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                code: 404,
                message: '救助申请不存在'
            });
        }

        // 获取更新后的数据
        const [rescueApps] = await pool.execute(
            `SELECT r.*, u.real_name as assigned_to_name 
             FROM rescue_applications r 
             LEFT JOIN users u ON r.assigned_to = u.id 
             WHERE r.id = ?`,
            [rescueId]
        );

        const updatedRescue = rescueApps[0];

        console.log('✅ 救助申请更新成功:', updatedRescue.id, '状态:', updatedRescue.status);

        res.json({
            code: 200,
            message: '更新成功',
            data: updatedRescue
        });

    } catch (error) {
        console.error('❌ 更新救助申请错误:', error);
        res.status(500).json({
            code: 500,
            message: '更新救助申请失败',
            error: error.message
        });
    }
});

// 示例后端API（server.js中）
app.post('/api/tasks', authenticateToken, async (req, res) => {
    try {
        const {
            title, description, assigned_to,
            cat_id, rescue_id, task_type,
            priority, due_date
        } = req.body;

        console.log('创建任务请求数据:', req.body);

        if (!title || !assigned_to) {
            return res.status(400).json({
                code: 400,
                message: '请填写任务标题并指定执行人'
            });
        }

        const pool = require('./config/database');

        const [result] = await pool.execute(
            `INSERT INTO tasks (
                title, description, assigned_by, assigned_to,
                cat_id, rescue_id, task_type, priority,
                status, due_date, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, NOW(), NOW())`,
            [
                title,
                description || null,
                req.userId, // 当前用户ID
                assigned_to,
                cat_id || null,
                rescue_id || null,
                task_type || 'other',
                priority || 'medium',
                due_date || null
            ]
        );

        const taskId = result.insertId;

        // 获取创建的任务详情
        const [tasks] = await pool.execute(
            `SELECT t.*, 
                u1.real_name as assigned_by_name,
                u2.real_name as assigned_to_name
             FROM tasks t
             LEFT JOIN users u1 ON t.assigned_by = u1.id
             LEFT JOIN users u2 ON t.assigned_to = u2.id
             WHERE t.id = ?`,
            [taskId]
        );

        console.log('任务创建成功，ID:', taskId);

        res.status(201).json({
            code: 200,
            message: '创建任务成功',
            data: tasks[0]
        });

    } catch (error) {
        console.error('创建任务错误:', error);
        res.status(500).json({
            code: 500,
            message: '创建任务失败',
            error: error.message
        });
    }
});

// 分配救助申请（队长专用）
app.put('/api/rescue-applications/:id/assign', authenticateToken, async (req, res) => {
    try {
        const rescueId = req.params.id;
        const userId = req.userId;
        const { assigned_to, task_title } = req.body;

        console.log('========== [后台] 分配救助申请 ==========');
        console.log('队长ID:', userId, '救助ID:', rescueId);
        console.log('分配参数:', { assigned_to, task_title });

        if (!assigned_to) {
            return res.status(400).json({
                code: 400,
                message: '请指定分配队员'
            });
        }

        const pool = require('./config/database');

        // 检查用户权限 - 必须是队长或管理员
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0 || (users[0].role !== 'team_leader' && users[0].role !== 'admin')) {
            return res.status(403).json({
                code: 403,
                message: '需要队长或管理员权限'
            });
        }

        // 检查队员是否存在
        const [members] = await pool.execute(
            'SELECT id FROM users WHERE id = ? AND role IN (?, ?)',
            [assigned_to, 'team_member', 'team_leader']
        );

        if (members.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '指定的队员不存在'
            });
        }

        // 开启事务
        const connection = await pool.getConnection();
        await connection.beginTransaction();

        try {
            // 1. 获取救助申请信息
            const [rescues] = await connection.execute(
                'SELECT * FROM rescue_applications WHERE id = ?',
                [rescueId]
            );

            if (rescues.length === 0) {
                throw new Error('救助申请不存在');
            }

            const rescue = rescues[0];

            // 2. 更新救助申请状态
            await connection.execute(
                `UPDATE rescue_applications 
                 SET assigned_to = ?, status = 'assigned', updated_at = NOW()
                 WHERE id = ?`,
                [assigned_to, rescueId]
            );

            // 3. 创建任务
            const title = task_title || `救助${rescue.cat_name || '猫咪'}`;
            const description = `救助申请：${rescue.cat_name || '猫咪'}，位置：${rescue.location}。情况：${rescue.situation}`;

            const [taskResult] = await connection.execute(
                `INSERT INTO tasks 
                (title, description, assigned_by, assigned_to, rescue_id, 
                 task_type, priority, status, due_date, created_at)
                VALUES (?, ?, ?, ?, ?, 'rescue', ?, 'pending', DATE_ADD(NOW(), INTERVAL 3 DAY), NOW())`,
                [
                    title,
                    description,
                    userId,
                    assigned_to,
                    rescueId,
                    rescue.urgency_level === 'high' ? 'high' : 'medium'
                ]
            );

            const taskId = taskResult.insertId;

            // 提交事务
            await connection.commit();

            console.log('✅ 分配成功，任务ID:', taskId);

            res.json({
                code: 200,
                message: '分配成功',
                data: {
                    task_id: taskId,
                    rescue_id: rescueId
                }
            });

        } catch (error) {
            // 回滚事务
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

    } catch (error) {
        console.error('分配救助申请错误:', error);
        res.status(500).json({
            code: 500,
            message: '分配失败',
            error: error.message
        });
    }
});

// 拒绝救助申请
app.put('/api/rescue-applications/:id/reject', authenticateToken, async (req, res) => {
    try {
        const rescueId = req.params.id;
        const userId = req.userId;
        const { reason } = req.body;

        console.log('========== [后台] 拒绝救助申请 ==========');
        console.log('用户ID:', userId, '救助ID:', rescueId);

        const pool = require('./config/database');

        // 检查用户权限
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0 || (users[0].role !== 'team_leader' && users[0].role !== 'admin')) {
            return res.status(403).json({
                code: 403,
                message: '需要队长或管理员权限'
            });
        }

        const [result] = await pool.execute(
            `UPDATE rescue_applications 
             SET status = 'rejected', 
                 feedback = CONCAT(IFNULL(feedback, ''), ?),
                 updated_at = NOW()
             WHERE id = ?`,
            [reason ? `\n拒绝原因：${reason}` : '\n申请已被拒绝', rescueId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                code: 404,
                message: '救助申请不存在'
            });
        }

        res.json({
            code: 200,
            message: '拒绝成功'
        });

    } catch (error) {
        console.error('拒绝救助申请错误:', error);
        res.status(500).json({
            code: 500,
            message: '拒绝失败'
        });
    }
});
// ==================== 领养审核功能（修复版） ====================

// 1. 获取领养申请列表 - 修复字段映射
app.get('/api/adoption-applications', authenticateToken, async (req, res) => {
    console.log('📋 [修复版] 获取领养申请列表');
    console.log('📌 请求用户ID:', req.userId);
    console.log('📌 查询参数:', req.query);

    try {
        const pool = require('./config/database');

        // 检查用户权限
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [req.userId]
        );

        if (users.length === 0) {
            return res.status(401).json({
                code: 401,
                message: '用户不存在'
            });
        }

        const userRole = users[0].role;
        const allowedRoles = ['admin', 'team_leader', 'team_member'];

        if (!allowedRoles.includes(userRole)) {
            return res.status(403).json({
                code: 403,
                message: '需要队员以上权限'
            });
        }

        console.log('✅ 权限验证通过，角色:', userRole);

        const { status, limit = 100, offset = 0 } = req.query;

        // 🔥 修复：包含所有需要的字段
        let query = `SELECT aa.*, 
                            u1.real_name as applicant_name, 
                            u1.phone as applicant_phone, 
                            u1.email as applicant_email,
                            u2.real_name as reviewer_name,
                            c.name as cat_name, 
                            c.color as cat_color, 
                            c.health_status,
                            c.description as cat_description,
                            c.age as cat_age,
                            c.gender as cat_gender
                     FROM adoption_applications aa
                     LEFT JOIN users u1 ON aa.user_id = u1.id
                     LEFT JOIN users u2 ON aa.reviewed_by = u2.id
                     LEFT JOIN cats c ON aa.cat_id = c.id
                     WHERE 1=1 `;
        const params = [];

        if (status) {
            query += 'AND aa.status = ? ';
            params.push(status);
        }

        query += 'ORDER BY aa.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        console.log('📊 执行SQL:', query);
        console.log('📊 参数:', params);

        const [applications] = await pool.execute(query, params);

        // 解析照片JSON
        applications.forEach(app => {
            if (app.proof_photos) {
                try {
                    app.proof_photos = JSON.parse(app.proof_photos);
                } catch (e) {
                    console.log('照片解析错误:', e);
                    app.proof_photos = [];
                }
            }
        });

        console.log('✅ 获取到', applications.length, '条记录');

        res.json({
            code: 200,
            message: '获取领养申请成功',
            data: {
                list: applications,
                total: applications.length
            }
        });
    } catch (error) {
        console.error('❌ 获取领养申请失败:', error);
        console.error('❌ 错误堆栈:', error.stack);
        res.status(500).json({
            code: 500,
            message: '服务器错误',
            error: error.message
        });
    }
});

// 2. 获取单个领养申请详情 - 修复字段映射
app.get('/api/adoption-applications/:id', authenticateToken, async (req, res) => {
    console.log('🔍 [修复版] 获取领养申请详情');
    console.log('📌 申请ID:', req.params.id);

    try {
        const pool = require('./config/database');

        // 🔥 修复：包含所有需要的字段
        const [applications] = await pool.execute(
            `SELECT aa.*, 
                    u1.real_name as applicant_name, 
                    u1.phone as applicant_phone, 
                    u1.email as applicant_email,
                    u2.real_name as reviewer_name,
                    c.name as cat_name, 
                    c.color as cat_color, 
                    c.health_status,
                    c.description as cat_description,
                    c.age as cat_age,
                    c.gender as cat_gender,
                    c.avatar_url as cat_avatar
             FROM adoption_applications aa
             LEFT JOIN users u1 ON aa.user_id = u1.id
             LEFT JOIN users u2 ON aa.reviewed_by = u2.id
             LEFT JOIN cats c ON aa.cat_id = c.id
             WHERE aa.id = ?`,
            [req.params.id]
        );

        if (applications.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '领养申请不存在'
            });
        }

        const application = applications[0];

        // 解析照片JSON
        if (application.proof_photos) {
            try {
                application.proof_photos = JSON.parse(application.proof_photos);
            } catch (e) {
                console.log('解析照片失败:', e);
                application.proof_photos = [];
            }
        }

        console.log('✅ 获取详情成功，申请ID:', application.id);
        console.log('📝 申请状态:', application.status);
        console.log('👤 申请人:', application.applicant_name);
        console.log('🐱 猫咪:', application.cat_name);

        res.json({
            code: 200,
            message: '获取领养申请成功',
            data: application
        });
    } catch (error) {
        console.error('获取领养申请详情失败:', error);
        res.status(500).json({
            code: 500,
            message: '服务器错误',
            error: error.message
        });
    }
});

// 3. 审核领养申请（添加更多操作）
// 3.1 审核领养申请 - 核心接口
app.put('/api/adoption-applications/:id/review', authenticateToken, async (req, res) => {
    console.log('📝 审核领养申请');
    console.log('📌 申请ID:', req.params.id);
    console.log('📌 请求体:', req.body);
    console.log('📌 审核人ID:', req.userId);

    try {
        const { status, review_feedback } = req.body;
        const applicationId = req.params.id;
        const reviewerId = req.userId;

        // 验证输入
        if (!status || !['approved', 'rejected'].includes(status)) {
            return res.status(400).json({
                code: 400,
                message: '无效的审核状态'
            });
        }

        if (!review_feedback || review_feedback.trim() === '') {
            return res.status(400).json({
                code: 400,
                message: '请填写审核意见'
            });
        }

        const pool = require('./config/database');

        // 检查权限
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [reviewerId]
        );

        if (users.length === 0) {
            return res.status(401).json({
                code: 401,
                message: '用户不存在'
            });
        }

        const userRole = users[0].role;
        const allowedRoles = ['admin', 'team_leader'];

        if (!allowedRoles.includes(userRole)) {
            return res.status(403).json({
                code: 403,
                message: '需要管理员或队长权限'
            });
        }

        // 检查申请是否存在且处于可审核状态
        const [applications] = await pool.execute(
            'SELECT * FROM adoption_applications WHERE id = ?',
            [applicationId]
        );

        if (applications.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '领养申请不存在'
            });
        }

        const application = applications[0];

        // 检查状态是否允许审核
        if (!['pending', 'reviewing'].includes(application.status)) {
            return res.status(400).json({
                code: 400,
                message: '申请当前状态不允许审核'
            });
        }

        // 执行审核更新
        const [result] = await pool.execute(
            `UPDATE adoption_applications 
             SET status = ?, 
                 review_feedback = ?, 
                 reviewed_by = ?, 
                 review_date = NOW(), 
                 updated_at = NOW()
             WHERE id = ?`,
            [status, review_feedback, reviewerId, applicationId]
        );

        if (result.affectedRows === 0) {
            return res.status(500).json({
                code: 500,
                message: '审核更新失败'
            });
        }

        // 如果审核通过，更新猫咪状态
        if (status === 'approved') {
            await pool.execute(
                `UPDATE cats 
                 SET adoption_status = 'not_available', 
                     current_status = 'adopted', 
                     updated_at = NOW()
                 WHERE id = ?`,
                [application.cat_id]
            );

            // 将其他对该猫咪的申请设置为拒绝
            await pool.execute(
                `UPDATE adoption_applications 
                 SET status = 'rejected', 
                     review_feedback = '该猫咪已被其他申请人领养',
                     updated_at = NOW()
                 WHERE cat_id = ? 
                   AND id != ? 
                   AND status IN ('pending', 'reviewing')`,
                [application.cat_id, applicationId]
            );
        }

        console.log('✅ 审核成功，申请ID:', applicationId, '状态:', status);

        res.json({
            code: 200,
            message: '审核成功',
            data: {
                id: applicationId,
                status: status
            }
        });

    } catch (error) {
        console.error('❌ 审核失败:', error);
        console.error('❌ 错误堆栈:', error.stack);
        res.status(500).json({
            code: 500,
            message: '服务器错误',
            error: error.message
        });
    }
});

app.get('/api/adoption-feedbacks/overdue/count', authenticateToken, async (req, res) => {
    try {
        const pool = require('./config/database');
        // 示例查询：假设反馈应每月提交，查找超过30天未提交反馈的领养记录
        const [results] = await pool.query(`
            SELECT COUNT(*) as count 
            FROM adoptions a
            LEFT JOIN adoption_feedbacks af ON a.id = af.adoption_id 
                AND af.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
            WHERE a.status = 'approved' 
            AND af.id IS NULL
            AND a.adoption_date <= DATE_SUB(NOW(), INTERVAL 30 DAY)
        `);
        res.json({ code: 200, data: { count: results[0].count || 0 } });
    } catch (error) {
        console.error('获取超期反馈数量失败:', error);
        res.json({ code: 200, data: { count: 0 } }); // 出错时返回0，不影响前端显示
    }
});

// 4. 开始审核领养申请（新添加）
app.post('/api/adoption-applications/:id/start-review', authenticateToken, async (req, res) => {
    console.log('▶️ 开始审核领养申请');
    console.log('📌 申请ID:', req.params.id);

    try {
        const pool = require('./config/database');
        const applicationId = req.params.id;
        const userId = req.userId;

        // 检查权限
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            return res.status(401).json({
                code: 401,
                message: '用户不存在'
            });
        }

        const userRole = users[0].role;
        const allowedRoles = ['admin', 'team_leader'];

        if (!allowedRoles.includes(userRole)) {
            return res.status(403).json({
                code: 403,
                message: '需要管理员或队长权限'
            });
        }

        // 更新申请状态为审核中
        const [result] = await pool.execute(
            `UPDATE adoption_applications 
             SET status = 'reviewing', reviewed_by = ?, updated_at = NOW()
             WHERE id = ? AND status = 'pending'`,
            [userId, applicationId]
        );

        if (result.affectedRows === 0) {
            return res.status(400).json({
                code: 400,
                message: '申请不存在或状态不正确'
            });
        }

        res.json({
            code: 200,
            message: '开始审核成功'
        });

    } catch (error) {
        console.error('开始审核失败:', error);
        res.status(500).json({
            code: 500,
            message: '服务器错误'
        });
    }
});
// ==================== 领养跟踪 ====================

// 获取领养反馈列表
router.get('/adoption-feedbacks', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const { status, limit = 100, offset = 0 } = req.query;

        let query = `SELECT af.*, 
                            aa.cat_id, aa.user_id as adopter_id,
                            u.real_name as adopter_name, u.phone as adopter_phone,
                            c.name as cat_name, c.color,
                            u2.real_name as reviewer_name
                     FROM adoption_feedbacks af
                     LEFT JOIN adoption_applications aa ON af.adoption_id = aa.id
                     LEFT JOIN users u ON aa.user_id = u.id
                     LEFT JOIN cats c ON aa.cat_id = c.id
                     LEFT JOIN users u2 ON af.reviewed_by = u2.id
                     WHERE 1=1 `;
        const params = [];

        if (status === 'overdue') {
            // 超期未交的反馈（领养超过1个月但无反馈）
            const oneMonthAgo = new Date();
            oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

            query = `SELECT 
                        NULL as id, 
                        aa.id as adoption_id, 
                        aa.cat_id,
                        aa.user_id as adopter_id,
                        u.real_name as adopter_name, u.phone as adopter_phone,
                        c.name as cat_name, c.color,
                        'overdue' as status,
                        CONCAT('领养已超过1个月，未提交反馈。领养日期：', 
                               DATE_FORMAT(aa.created_at, '%Y-%m-%d')) as description
                     FROM adoption_applications aa
                     LEFT JOIN users u ON aa.user_id = u.id
                     LEFT JOIN cats c ON aa.cat_id = c.id
                     LEFT JOIN adoption_feedbacks af ON aa.id = af.adoption_id
                     WHERE aa.status = 'approved' 
                       AND aa.created_at < ?
                       AND af.id IS NULL
                     ORDER BY aa.created_at ASC
                     LIMIT ? OFFSET ?`;

            params.push(oneMonthAgo.toISOString().split('T')[0], parseInt(limit), parseInt(offset));
        } else if (status) {
            query += 'AND af.status = ? ';
            params.push(status);

            query += 'ORDER BY af.submitted_at DESC LIMIT ? OFFSET ?';
            params.push(parseInt(limit), parseInt(offset));
        } else {
            query += 'ORDER BY COALESCE(af.submitted_at, aa.created_at) DESC LIMIT ? OFFSET ?';
            params.push(parseInt(limit), parseInt(offset));
        }

        const [feedbacks] = await pool.execute(query, params);

        // 解析照片JSON
        feedbacks.forEach(feedback => {
            if (feedback.photos) {
                try {
                    feedback.photos = JSON.parse(feedback.photos);
                } catch (e) {
                    feedback.photos = [];
                }
            }
        });

        res.json({
            code: 200,
            message: '获取领养反馈成功',
            data: {
                list: feedbacks,
                total: feedbacks.length
            }
        });
    } catch (error) {
        console.error('获取领养反馈失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 审核领养反馈
router.put('/adoption-feedbacks/:id/review', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const feedbackId = req.params.id;
        const userId = req.user.id;
        const { review_comment } = req.body;

        if (!review_comment) {
            return res.status(400).json({
                code: 400,
                message: '请填写审核意见'
            });
        }

        // 检查反馈是否存在
        const [feedbacks] = await pool.execute(
            'SELECT id FROM adoption_feedbacks WHERE id = ?',
            [feedbackId]
        );

        if (feedbacks.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '领养反馈不存在'
            });
        }

        await pool.execute(
            `UPDATE adoption_feedbacks 
             SET status = 'reviewed', reviewed_by = ?, review_comment = ?
             WHERE id = ?`,
            [userId, review_comment, feedbackId]
        );

        res.json({
            code: 200,
            message: '审核成功'
        });
    } catch (error) {
        console.error('审核领养反馈失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// ==================== 异常提醒 ====================

// 获取异常提醒
router.get('/alerts', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const userId = req.user.id;
        const { type, is_urgent, limit = 100, offset = 0 } = req.query;

        let query = `SELECT n.*, un.is_read, un.read_at
                     FROM notifications n
                     LEFT JOIN user_notifications un ON n.id = un.notification_id AND un.user_id = ?
                     WHERE (un.user_id = ? OR n.target_role IN (?, 'all'))
                     AND n.is_active = true `;
        const params = [userId, userId, 'team_leader'];

        if (type) {
            query += 'AND n.type = ? ';
            params.push(type);
        }

        if (is_urgent) {
            query += 'AND n.is_urgent = ? ';
            params.push(is_urgent === 'true');
        }

        query += 'ORDER BY n.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [alerts] = await pool.execute(query, params);

        res.json({
            code: 200,
            message: '获取异常提醒成功',
            data: {
                list: alerts,
                total: alerts.length
            }
        });
    } catch (error) {
        console.error('获取异常提醒失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 标记通知为已读
router.put('/alerts/:id/read', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const alertId = req.params.id;
        const userId = req.user.id;

        // 检查是否已存在用户通知记录
        const [existing] = await pool.execute(
            'SELECT id FROM user_notifications WHERE user_id = ? AND notification_id = ?',
            [userId, alertId]
        );

        if (existing.length > 0) {
            // 更新现有记录
            await pool.execute(
                'UPDATE user_notifications SET is_read = true, read_at = NOW() WHERE id = ?',
                [existing[0].id]
            );
        } else {
            // 插入新记录
            await pool.execute(
                'INSERT INTO user_notifications (user_id, notification_id, is_read, read_at) VALUES (?, ?, true, NOW())',
                [userId, alertId]
            );
        }

        res.json({
            code: 200,
            message: '标记为已读成功'
        });
    } catch (error) {
        console.error('标记为已读失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// ==================== 系统通知管理 ====================

// 获取系统通知
router.get('/notifications', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const { type, target_role, is_urgent, is_active, limit = 100, offset = 0 } = req.query;

        let query = `SELECT n.*, u.real_name as creator_name
                     FROM notifications n
                     LEFT JOIN users u ON n.created_by = u.id
                     WHERE 1=1 `;
        const params = [];

        if (type) {
            query += 'AND n.type = ? ';
            params.push(type);
        }

        if (target_role) {
            query += 'AND n.target_role = ? ';
            params.push(target_role);
        }

        if (is_urgent) {
            query += 'AND n.is_urgent = ? ';
            params.push(is_urgent === 'true');
        }

        if (is_active) {
            query += 'AND n.is_active = ? ';
            params.push(is_active === 'true');
        }

        query += 'ORDER BY n.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [notifications] = await pool.execute(query, params);

        res.json({
            code: 200,
            message: '获取系统通知成功',
            data: {
                list: notifications,
                total: notifications.length
            }
        });
    } catch (error) {
        console.error('获取系统通知失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 发布系统通知
router.post('/notifications', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const userId = req.user.id;
        const { title, content, type = 'system', target_role = 'all', is_urgent = false } = req.body;

        if (!title || !content) {
            return res.status(400).json({
                code: 400,
                message: '请填写通知标题和内容'
            });
        }

        const [result] = await pool.execute(
            `INSERT INTO notifications (
                title, content, type, target_role, is_urgent,
                is_active, created_by, created_at
            ) VALUES (?, ?, ?, ?, ?, true, ?, NOW())`,
            [title, content, type, target_role, is_urgent, userId]
        );

        res.status(201).json({
            code: 200,
            message: '发布通知成功',
            data: {
                id: result.insertId
            }
        });
    } catch (error) {
        console.error('发布通知失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 更新系统通知
router.put('/notifications/:id', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const notificationId = req.params.id;
        const { title, content, type, target_role, is_urgent, is_active } = req.body;

        // 检查通知是否存在
        const [notifications] = await pool.execute(
            'SELECT id FROM notifications WHERE id = ?',
            [notificationId]
        );

        if (notifications.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '通知不存在'
            });
        }

        // 构建更新语句
        const updateFields = [];
        const updateValues = [];

        if (title !== undefined) {
            updateFields.push('title = ?');
            updateValues.push(title);
        }
        if (content !== undefined) {
            updateFields.push('content = ?');
            updateValues.push(content);
        }
        if (type !== undefined) {
            updateFields.push('type = ?');
            updateValues.push(type);
        }
        if (target_role !== undefined) {
            updateFields.push('target_role = ?');
            updateValues.push(target_role);
        }
        if (is_urgent !== undefined) {
            updateFields.push('is_urgent = ?');
            updateValues.push(is_urgent);
        }
        if (is_active !== undefined) {
            updateFields.push('is_active = ?');
            updateValues.push(is_active);
        }

        if (updateFields.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '没有要更新的字段'
            });
        }

        updateValues.push(notificationId);

        await pool.execute(
            `UPDATE notifications SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        res.json({
            code: 200,
            message: '更新通知成功'
        });
    } catch (error) {
        console.error('更新通知失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 队长登录API（重用队员登录逻辑）
router.post('/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ code: 400, message: '用户名和密码不能为空' });
        }

        // 查询用户，只允许队长和管理员登录
        const [users] = await pool.execute(
            'SELECT * FROM users WHERE username = ? AND role IN (?, ?)',
            [username, 'team_leader', 'admin']
        );

        if (users.length === 0) {
            return res.status(401).json({ code: 401, message: '用户名或密码错误' });
        }

        const user = users[0];

        // 验证密码（支持明文和bcrypt）
        let isValidPassword = false;

        // 检查是否是明文密码（测试用）
        if (password === '123456' && (user.password === '123456' || !user.password.includes('$2a$'))) {
            console.log('使用明文密码验证成功');
            isValidPassword = true;
        } else {
            // 尝试bcrypt验证
            isValidPassword = await bcrypt.compare(password, user.password);
        }

        if (!isValidPassword) {
            return res.status(401).json({ code: 401, message: '用户名或密码错误' });
        }

        // 检查用户状态
        if (user.status !== 'active') {
            return res.status(403).json({
                code: 403,
                message: `账号${user.status === 'inactive' ? '未激活' : '已封禁'}`
            });
        }

        // 生成JWT Token
        const jwt = require('jsonwebtoken');
        const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

        const token = jwt.sign(
            {
                id: user.id,
                userId: user.id,
                role: user.role,
                username: user.username,
                real_name: user.real_name
            },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        console.log(`队长 ${username} 登录成功`);

        res.json({
            code: 200,
            message: '登录成功',
            data: {
                token,
                user: {
                    id: user.id,
                    username: user.username,
                    real_name: user.real_name,
                    role: user.role,
                    department: user.department,
                    phone: user.phone,
                    email: user.email
                }
            }
        });

    } catch (error) {
        console.error('队长登录失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 测试路由
router.get('/test', authenticateToken, requireTeamLeader, async (req, res) => {
    res.json({
        code: 200,
        message: '队长API工作正常',
        data: {
            user: req.user,
            timestamp: new Date().toISOString()
        }
    });
});

module.exports = router;


// 页面路由
app.get('/member-dashboard.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'member-dashboard.html'));
});

app.get('/login-member.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'login-member.html'));
});


// ==================== 辅助函数 ====================
async function checkUserPermission(userId, allowedRoles) {
    try {
        const pool = require('./config/database');

        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        return users.length > 0 && allowedRoles.includes(users[0].role);
    } catch (error) {
        console.error('权限检查错误:', error);
        return false;
    }
}


// ==================== 首页路由 ====================
// 只对非API请求返回前端页面
app.get('*', (req, res, next) => {
    // 排除API路由和静态文件
    if (req.path.startsWith('/api/') || req.path.startsWith('/public/')) {
        return next();
    }

    // 排除特定的静态资源扩展名
    const staticExtensions = ['.js', '.css', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.json'];
    const hasExtension = staticExtensions.some(ext => req.path.endsWith(ext));

    if (hasExtension) {
        return next();
    }

    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});



// ==================== 请求日志中间件 ====================
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    console.log('请求头:', req.headers);
    console.log('请求体:', req.body);
    next();
});

// ==================== 小程序专用路由 ====================

// ==================== 认证相关接口 ====================

// 1. 小程序登录接口
app.post('/api/auth/login-miniapp', async (req, res) => {
    try {
        const { username, password } = req.body;

        console.log('========== 小程序登录 ==========');
        console.log('用户名:', username);
        console.log('密码长度:', password ? password.length : 0);

        if (!username || !password) {
            return res.status(400).json({
                code: 400,
                message: '请填写用户名和密码'
            });
        }

        const pool = require('./config/database');

        console.log(`小程序用户 ${username} 尝试登录`);

        // 查找用户
        const [users] = await pool.execute(
            'SELECT * FROM users WHERE username = ?',
            [username]
        );

        if (users.length === 0) {
            console.log(`用户 ${username} 不存在`);
            return res.status(401).json({
                code: 401,
                message: '用户名或密码错误'
            });
        }

        // 修改登录接口中的密码验证部分
        const user = users[0];
        console.log('找到用户:', user.username, '数据库密码:', user.password);

        // ✅ 直接比较明文密码
        if (password !== user.password) {
            console.log('密码验证失败');
            return res.status(401).json({
                code: 401,
                message: '用户名或密码错误'
            });
        }

        console.log('✅ 明文密码验证成功');

        // 检查用户状态
        if (user.status !== 'active') {
            console.log('用户状态异常:', user.status);
            return res.status(403).json({
                code: 403,
                message: `账号${user.status === 'inactive' ? '未激活' : '已封禁'}`
            });
        }

        // 生成token
        const token = jwt.sign(
            {
                id: user.id,
                userId: user.id,
                role: user.role,
                username: user.username,
                real_name: user.real_name
            },
            JWT_SECRET,
            { expiresIn: '30d' }
        );

        // 移除密码字段
        const { password: _, ...userWithoutPassword } = user;

        console.log(`✅ 小程序用户 ${username} (${user.role}) 登录成功`);
        console.log('生成的token:', token.substring(0, 50) + '...');

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: '登录成功',
            data: {
                token,
                user: userWithoutPassword
            }
        });
    } catch (error) {
        console.error('❌ 小程序登录错误:', error);
        res.status(500).json({
            code: 500,
            message: '登录失败，服务器错误',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// 2. 用户注册接口
app.post('/api/auth/register', async (req, res) => {
    try {
        const {
            username, password, real_name,
            phone, email, department, student_id
        } = req.body;

        if (!username || !password || !real_name) {
            return res.status(400).json({
                code: 400,
                message: '请填写必填项（用户名、密码、真实姓名）'
            });
        }

        const pool = require('./config/database');

        // 检查用户名是否已存在
        const [existingUsers] = await pool.execute(
            'SELECT id FROM users WHERE username = ?',
            [username]
        );

        if (existingUsers.length > 0) {
            return res.status(400).json({
                code: 400,
                message: '用户名已存在'
            });
        }

        // 检查学号是否已注册
        if (student_id) {
            const [existingStudent] = await pool.execute(
                'SELECT id FROM users WHERE student_id = ?',
                [student_id]
            );
            if (existingStudent.length > 0) {
                return res.status(400).json({
                    code: 400,
                    message: '学号已注册'
                });
            }
        }

        // 加密密码
        const hashedPassword = await bcrypt.hash(password, 10);

        // 插入用户，默认为普通学生角色
        const [result] = await pool.execute(
            `INSERT INTO users (
        username, password, real_name, role, phone, email,
        department, student_id, status, avatar_url, created_at, updated_at
    ) VALUES (?, ?, ?, 'student', ?, ?, ?, ?, 'active', NULL, NOW(), NOW())`,
            [
                username, password, real_name,  // ✅ 直接存储明文密码
                phone || null, email || null,
                department || null, student_id || null
            ]
        );

        // 获取用户信息（不包含密码）
        const [newUser] = await pool.execute(
            `SELECT id, username, real_name, role, phone, email,
                    department, student_id, status, created_at
             FROM users WHERE id = ?`,
            [result.insertId]
        );

        // 生成token
        const token = jwt.sign(
            {
                id: newUser[0].id,
                userId: newUser[0].id,
                role: newUser[0].role,
                username: newUser[0].username,
                real_name: newUser[0].real_name
            },
            JWT_SECRET,
            { expiresIn: '30d' }
        );

        res.setHeader('Content-Type', 'application/json');
        res.status(201).json({
            code: 200,
            message: '注册成功',
            data: {
                token,
                user: newUser[0]
            }
        });
    } catch (error) {
        console.error('注册错误:', error);
        res.status(500).json({
            code: 500,
            message: '注册失败，服务器错误'
        });
    }
});

// 3. 检查用户名是否可用
app.get('/api/auth/check-username', async (req, res) => {
    try {
        const { username } = req.query;

        if (!username) {
            return res.status(400).json({
                code: 400,
                message: '请提供用户名'
            });
        }

        const pool = require('./config/database');

        const [users] = await pool.execute(
            'SELECT id FROM users WHERE username = ?',
            [username]
        );

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: 'success',
            data: {
                available: users.length === 0
            }
        });
    } catch (error) {
        console.error('检查用户名错误:', error);
        res.status(500).json({
            code: 500,
            message: '检查用户名失败'
        });
    }
});

// 4. 检查学号是否可用
app.get('/api/auth/check-student-id', async (req, res) => {
    try {
        const { student_id } = req.query;

        if (!student_id) {
            return res.status(400).json({
                code: 400,
                message: '请提供学号'
            });
        }

        const pool = require('./config/database');

        const [users] = await pool.execute(
            'SELECT id FROM users WHERE student_id = ?',
            [student_id]
        );

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: 'success',
            data: {
                available: users.length === 0
            }
        });
    } catch (error) {
        console.error('检查学号错误:', error);
        res.status(500).json({
            code: 500,
            message: '检查学号失败'
        });
    }
});

// ==================== 猫咪相关接口 ====================

// ==================== 猫咪图片上传配置 ====================

// 确保猫咪图片上传目录存在
const catsDir = path.join(__dirname, 'uploads', 'cats');
if (!fs.existsSync(catsDir)) {
    fs.mkdirSync(catsDir, { recursive: true });
    console.log(`✅ 创建猫咪图片目录: ${catsDir}`);
}

// 猫咪图片上传中间件
const catsUpload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => {
            cb(null, catsDir);
        },
        filename: (req, file, cb) => {
            const timestamp = Date.now();
            const randomStr = Math.random().toString(36).substring(2, 8);
            const ext = path.extname(file.originalname) || '.jpg';
            const filename = `cat_${timestamp}_${randomStr}${ext}`;
            cb(null, filename);
        }
    }),
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB
    }
});

// ==================== 猫咪图片上传接口 ====================

// 猫咪图片上传接口（通用）
// 确保猫咪图片上传接口存在并正确配置
app.post('/api/miniapp/cats/upload', authenticateToken, catsUpload.array('photos', 10), async (req, res) => {
    console.log('🎯 猫咪图片上传接口被调用');

    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '没有上传文件'
            });
        }

        const files = req.files;

        console.log('✅ 收到猫咪图片:', {
            fileCount: files.length,
            files: files.map(f => ({
                filename: f.filename,
                size: f.size,
                originalname: f.originalname,
                path: f.path
            }))
        });

        // 🔥 关键：确保返回的是相对路径，不是临时路径
        const photoUrls = files.map(file => {
            // 应该返回类似 "/uploads/cats/filename.jpg" 的路径
            return `/uploads/cats/${file.filename}`;
        });

        console.log('📤 返回的图片URL:', photoUrls);

        res.json({
            code: 200,
            message: '上传成功',
            data: {
                photos: photoUrls,  // 这里必须是服务器相对路径
                count: files.length
            }
        });

    } catch (error) {
        console.error('❌ 猫咪图片上传失败:', error);
        res.status(500).json({
            code: 500,
            message: '上传失败',
            error: error.message
        });
    }
});

function formatDate(dateString) {
    try {
        const date = new Date(dateString);
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const diffDays = Math.floor(diff / (1000 * 60 * 60 * 24));

        if (diffDays === 0) {
            // 今天
            const hours = date.getHours().toString().padStart(2, '0');
            const minutes = date.getMinutes().toString().padStart(2, '0');
            return `今天 ${hours}:${minutes}`;
        } else if (diffDays === 1) {
            return '昨天';
        } else if (diffDays < 7) {
            return `${diffDays}天前`;
        } else {
            const month = (date.getMonth() + 1).toString().padStart(2, '0');
            const day = date.getDate().toString().padStart(2, '0');
            return `${month}-${day}`;
        }
    } catch (e) {
        // 如果解析失败，返回原始字符串或默认值
        return typeof dateString === 'string' ? dateString.substring(0, 10) : '未知时间';
    }
}
// 5. 小程序猫咪列表（简化版）- 不需要认证
// 完整的猫咪列表接口，包含筛选功能
app.get('/api/miniapp/cats', async (req, res) => {
    try {
        const pool = require('./config/database');
        const {
            keyword,
            page = 1,
            pageSize = 10,
            adoption_status,
            health_status,
            current_status,
            gender,
            sterilization_status,
            vaccination_status
        } = req.query;

        console.log('📋 接收到的请求参数:', req.query);

        let query = 'SELECT * FROM cats WHERE is_active = 1';
        let params = [];

        // 关键词搜索
        if (keyword && keyword.trim()) {
            const searchKeyword = `%${keyword.trim()}%`;
            query += ' AND (name LIKE ? OR color LIKE ? OR location LIKE ? OR description LIKE ?)';
            params.push(searchKeyword, searchKeyword, searchKeyword, searchKeyword);
        }

        // 领养状态筛选
        if (adoption_status && adoption_status !== '' && adoption_status !== 'undefined') {
            query += ' AND adoption_status = ?';
            params.push(adoption_status);
        }

        // 健康状况筛选
        if (health_status && health_status !== '' && health_status !== 'undefined') {
            query += ' AND health_status = ?';
            params.push(health_status);
        }

        // 当前状态筛选
        if (current_status && current_status !== '' && current_status !== 'undefined') {
            query += ' AND current_status = ?';
            params.push(current_status);
        }

        // 性别筛选
        if (gender && gender !== '' && gender !== 'undefined') {
            query += ' AND gender = ?';
            params.push(gender);
        }

        // 绝育状态筛选
        if (sterilization_status && sterilization_status !== '' && sterilization_status !== 'undefined') {
            query += ' AND sterilization_status = ?';
            params.push(sterilization_status);
        }

        // 疫苗接种状态筛选
        if (vaccination_status && vaccination_status !== '' && vaccination_status !== 'undefined') {
            query += ' AND vaccination_status = ?';
            params.push(vaccination_status);
        }

        console.log('🐱 构建的SQL查询:', query);
        console.log('🐱 SQL参数:', params);

        // 获取总数
        const countQuery = query.replace('SELECT *', 'SELECT COUNT(*) as total');
        const [countResult] = await pool.execute(countQuery, params);
        const total = countResult[0].total;

        // 分页
        const offset = (page - 1) * pageSize;
        query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(pageSize), offset);

        const [cats] = await pool.execute(query, params);

        console.log('✅ 查询结果:', cats.length, '只猫咪，总数:', total);

        // 🔥 修复：处理数据，确保图片URL正确
        const processedCats = cats.map(cat => {
            // 处理照片数据
            let photos = [];
            if (cat.photos && typeof cat.photos === 'string') {
                try {
                    const parsedPhotos = JSON.parse(cat.photos);
                    photos = Array.isArray(parsedPhotos) ? parsedPhotos : [parsedPhotos];
                } catch (e) {
                    photos = [];
                }
            } else if (Array.isArray(cat.photos)) {
                photos = cat.photos;
            }

            // 🔥 修复：确保照片URL是完整的
            const processedPhotos = photos.map(photo => {
                if (!photo) return '';
                // 如果是相对路径，保留原样（前端会处理）
                if (photo.startsWith('/uploads/')) {
                    return photo;
                }
                // 如果已经是完整URL，直接返回
                if (photo.startsWith('http')) {
                    return photo;
                }
                // 如果是文件名，构建完整路径
                return `/uploads/cats/${photo}`;
            }).filter(photo => photo !== '');

            // 处理头像URL
            let avatarUrl = cat.avatar_url || '';
            if (avatarUrl && !avatarUrl.startsWith('http') && !avatarUrl.startsWith('/uploads/')) {
                // 如果avatar_url是相对路径但不是标准格式
                avatarUrl = `/uploads/cats/${avatarUrl}`;
            }

            // 如果没有头像，但有照片，使用第一张照片作为头像
            if (!avatarUrl && processedPhotos.length > 0) {
                avatarUrl = processedPhotos[0];
            }

            // 确保必要字段存在
            cat.description = cat.description || '暂无描述';
            cat.color = cat.color || '未知';
            cat.age = cat.age || '未知';
            cat.location = cat.location || '未知位置';
            cat.personality = cat.personality || '暂无描述';

            // 格式化枚举字段
            cat.gender_text = getGenderText(cat.gender);
            cat.health_status_text = getHealthStatusText(cat.health_status);
            cat.adoption_status_text = getAdoptionStatusText(cat.adoption_status);
            cat.current_status_text = getCurrentStatusText(cat.current_status);
            cat.sterilization_status_text = getSterilizationStatusText(cat.sterilization_status);
            cat.vaccination_status_text = getVaccinationStatusText(cat.vaccination_status);

            // 返回处理后的数据
            return {
                ...cat,
                photos: processedPhotos,
                avatar_url: avatarUrl || '/images/default-cat.jpg'
            };
        });

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: processedCats,
                page: parseInt(page),
                pageSize: parseInt(pageSize),
                total: total,
                hasMore: processedCats.length >= pageSize
            }
        });

    } catch (error) {
        console.error('❌ 猫咪列表查询错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取猫咪列表失败',
            error: error.message,
            sqlMessage: error.sqlMessage
        });
    }
});

// 辅助函数：获取性别文本
function getGenderText(gender) {
    switch (gender) {
        case 'male': return '公';
        case 'female': return '母';
        default: return '未知';
    }
}

// 辅助函数：获取健康状态文本
function getHealthStatusText(status) {
    switch (status) {
        case 'healthy': return '健康';
        case 'ill': return '生病';
        case 'recovering': return '康复中';
        default: return '未知';
    }
}

// 辅助函数：获取领养状态文本
function getAdoptionStatusText(status) {
    switch (status) {
        case 'available': return '可领养';
        case 'not_available': return '不可领养';
        case 'pending': return '审核中';
        default: return '未知';
    }
}

// 辅助函数：获取当前状态文本
function getCurrentStatusText(status) {
    switch (status) {
        case 'in_campus': return '在校';
        case 'rescued': return '已救助';
        case 'adopted': return '已领养';
        case 'missing': return '走失';
        case 'passed_away': return '去世';
        default: return '未知';
    }
}

// 辅助函数：获取绝育状态文本
function getSterilizationStatusText(status) {
    switch (status) {
        case 'yes': return '已绝育';
        case 'no': return '未绝育';
        default: return '未知';
    }
}

// 辅助函数：获取疫苗接种状态文本
function getVaccinationStatusText(status) {
    switch (status) {
        case 'vaccinated': return '已接种';
        case 'not_vaccinated': return '未接种';
        default: return '未知';
    }
}
// 添加动态搜索接口

app.get('/api/miniapp/posts/search', async (req, res) => {
    try {
        const pool = require('./config/database');
        const { keyword, page = 1, pageSize = 10 } = req.query;

        console.log('🔍 动态搜索参数:', { keyword, page, pageSize });

        // 基础查询：获取动态、用户信息、猫咪信息
        let query = `
            SELECT p.*, 
                   u.real_name as user_name, 
                   u.avatar_url as user_avatar,
                   c.name as cat_name,
                   c.color as cat_color
            FROM posts p
            LEFT JOIN users u ON p.user_id = u.id
            LEFT JOIN cats c ON p.cat_id = c.id
            WHERE p.status = 'published'
        `;

        const params = [];

        // 关键词搜索 - 可以搜索posts表和cats表的字段
        if (keyword && keyword.trim()) {
            const searchKeyword = `%${keyword.trim()}%`;
            // 现在有c.前缀了，因为连接了cats表
            query += ' AND (p.title LIKE ? OR p.content LIKE ? OR p.location LIKE ? OR c.name LIKE ? OR c.color LIKE ?)';
            params.push(searchKeyword, searchKeyword, searchKeyword, searchKeyword, searchKeyword);
        }

        // 分页
        const offset = (page - 1) * pageSize;
        query += ' ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(pageSize), offset);

        console.log('📝 动态搜索SQL:', query);
        console.log('📝 SQL参数:', params);

        const [posts] = await pool.execute(query, params);

        console.log('✅ 动态搜索结果:', posts.length, '条');

        // 处理数据
        const processedPosts = posts.map(post => {
            // 处理照片
            if (post.photos && typeof post.photos === 'string') {
                try {
                    post.photos = JSON.parse(post.photos);
                } catch (e) {
                    post.photos = [];
                }
            }

            // 格式化日期
            if (post.created_at) {
                post.created_at = formatDate(post.created_at);
            }

            // 确保必要字段存在
            post.user_name = post.user_name || '匿名用户';
            post.like_count = post.like_count || 0;
            post.comment_count = post.comment_count || 0;
            post.title = post.title || '';
            post.content = post.content || '';
            post.cat_name = post.cat_name || '';

            return post;
        });

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: processedPosts,
                page: parseInt(page),
                pageSize: parseInt(pageSize)
            }
        });

    } catch (error) {
        console.error('❌ 动态搜索错误:', error);
        console.error('❌ SQL错误详情:', error.sqlMessage);

        res.status(500).json({
            code: 500,
            message: '搜索动态失败',
            error: error.message
        });
    }
});

// 6. 小程序猫咪详情 - 不需要认证
// 6. 小程序猫咪详情 - 不需要认证
app.get('/api/miniapp/cats/:id', async (req, res) => {
    try {
        const catId = req.params.id;
        console.log('========== 获取猫咪详情 ==========');
        console.log('猫咪ID:', catId);

        const pool = require('./config/database');

        const [cats] = await pool.execute(
            `SELECT c.* FROM cats c WHERE c.id = ? AND c.is_active = TRUE`,
            [catId]
        );

        if (cats.length === 0) {
            console.log(`猫咪 ${catId} 不存在`);
            return res.status(404).json({
                code: 404,
                message: '猫咪不存在'
            });
        }

        const cat = cats[0];
        console.log(`找到猫咪: ${cat.name}`);

        // 🔥 修复：处理照片数据
        let photos = [];
        if (cat.photos && typeof cat.photos === 'string') {
            try {
                const parsedPhotos = JSON.parse(cat.photos);
                photos = Array.isArray(parsedPhotos) ? parsedPhotos : [parsedPhotos];
            } catch (e) {
                photos = [];
            }
        } else if (Array.isArray(cat.photos)) {
            photos = cat.photos;
        }

        // 处理照片URL
        const processedPhotos = photos.map(photo => {
            if (!photo) return '';
            if (photo.startsWith('http')) return photo;
            if (photo.startsWith('/uploads/')) return photo;
            return `/uploads/cats/${photo}`;
        }).filter(photo => photo !== '');

        // 处理头像URL
        let avatarUrl = cat.avatar_url || '';
        if (avatarUrl && !avatarUrl.startsWith('http') && !avatarUrl.startsWith('/uploads/')) {
            avatarUrl = `/uploads/cats/${avatarUrl}`;
        }

        // 如果没有头像但有照片，使用第一张照片作为头像
        if (!avatarUrl && processedPhotos.length > 0) {
            avatarUrl = processedPhotos[0];
        }

        const processedCat = {
            ...cat,
            photos: processedPhotos,
            avatar_url: avatarUrl || '/images/default-cat.jpg',
            // 添加格式化字段
            gender_text: getGenderText(cat.gender),
            health_status_text: getHealthStatusText(cat.health_status),
            adoption_status_text: getAdoptionStatusText(cat.adoption_status),
            current_status_text: getCurrentStatusText(cat.current_status),
            sterilization_status_text: getSterilizationStatusText(cat.sterilization_status),
            vaccination_status_text: getVaccinationStatusText(cat.vaccination_status)
        };

        res.json({
            code: 200,
            message: 'success',
            data: processedCat
        });
    } catch (error) {
        console.error('获取猫咪详情错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取猫咪详情失败'
        });
    }
});
// 7. 获取可领养猫咪接口（用于领养申请选择）
app.get('/api/miniapp/cats/adoptable', authenticateToken, async (req, res) => {
    try {
        console.log('========== 获取可领养猫咪 ==========');
        console.log('用户ID:', req.userId);

        const limit = parseInt(req.query.limit) || 10;
        const pool = require('./config/database');

        const [cats] = await pool.execute(
            `SELECT id, name, color, avatar_url, age, gender, location
       FROM cats 
       WHERE is_active = TRUE 
       AND adoption_status = 'available'
       AND current_status IN ('in_campus', 'rescued')
       ORDER BY created_at DESC
       LIMIT ?`,
            [limit]
        );

        console.log(`找到 ${cats.length} 只可领养猫咪`);

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: 'success',
            data: {
                cats: cats
            }
        });
    } catch (error) {
        console.error('获取可领养猫咪错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取可领养猫咪失败'
        });
    }
});

// 8. 检查猫咪是否被收藏
app.get('/api/miniapp/cats/:id/is-favorite', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const catId = req.params.id;
        console.log('========== 检查收藏状态 ==========');
        console.log('用户ID:', userId, '猫咪ID:', catId);

        const pool = require('./config/database');

        const [favorites] = await pool.execute(
            'SELECT id FROM favorites WHERE user_id = ? AND cat_id = ?',
            [userId, catId]
        );

        const isFavorite = favorites.length > 0;
        console.log(`收藏状态: ${isFavorite}`);

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: 'success',
            data: {
                isFavorite: isFavorite
            }
        });
    } catch (error) {
        console.error('检查收藏状态错误:', error);
        res.status(500).json({
            code: 500,
            message: '检查收藏状态失败'
        });
    }
});

// 9. 小程序创建猫咪（队长权限）
app.post('/api/miniapp/cats', authenticateToken, async (req, res) => {
    try {
        console.log('========== 创建猫咪 ==========');
        console.log('用户ID:', req.userId);
        console.log('请求数据:', req.body);

        const pool = require('./config/database');

        // 检查权限：必须是队长
        const [user] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [req.userId]
        );

        if (user.length === 0 || user[0].role !== 'team_leader') {
            return res.status(403).json({
                code: 403,
                message: '需要队长权限'
            });
        }

        const {
            name, gender, age, color, health_status, personality,
            sterilization_status, vaccination_status, location,
            current_status, description, photos, avatar_url
        } = req.body;

        if (!name) {
            return res.status(400).json({
                code: 400,
                message: '猫咪名称不能为空'
            });
        }

        // 处理照片数据
        let photosJson = '[]';
        if (photos) {
            try {
                if (Array.isArray(photos)) {
                    photosJson = JSON.stringify(photos);
                } else if (typeof photos === 'string') {
                    // 清理照片URL，移除临时文件
                    const cleanedPhotos = this.cleanPhotoUrls(photos);
                    photosJson = JSON.stringify(cleanedPhotos);
                }
            } catch (e) {
                console.error('照片数据处理错误:', e);
                photosJson = '[]';
            }
        }

        const [result] = await pool.execute(
            `INSERT INTO cats (
        name, gender, age, color, health_status, personality,
        sterilization_status, vaccination_status, location,
        current_status, description, photos, avatar_url, adoption_status, rescue_status,
        created_by, updated_by, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'not_available', 'need_rescue', ?, ?, TRUE)`,
            [
                name,
                gender || 'unknown',
                age || null,
                color || null,
                health_status || 'unknown',
                personality || null,
                sterilization_status || 'unknown',
                vaccination_status || 'unknown',
                location || null,
                current_status || 'in_campus',
                description || null,
                photosJson,
                avatar_url || null,
                req.userId,
                req.userId
            ]
        );

        console.log('猫咪创建成功，ID:', result.insertId);

        // 获取刚创建的猫咪信息
        const [newCats] = await pool.execute(
            'SELECT * FROM cats WHERE id = ?',
            [result.insertId]
        );

        const newCat = newCats[0];

        // 处理返回数据中的照片
        if (newCat.photos && typeof newCat.photos === 'string') {
            try {
                newCat.photos = JSON.parse(newCat.photos);
            } catch (e) {
                newCat.photos = [];
            }
        }

        res.status(201).json({
            code: 200,
            message: '添加猫咪成功',
            data: newCat
        });
    } catch (error) {
        console.error('添加猫咪错误:', error);
        res.status(500).json({
            code: 500,
            message: '添加猫咪失败'
        });
    }
});

// 清理照片URL，移除临时文件
function cleanPhotoUrls(photosData) {
    try {
        let photos = [];

        if (typeof photosData === 'string') {
            photos = JSON.parse(photosData);
        } else if (Array.isArray(photosData)) {
            photos = photosData;
        }

        // 过滤掉临时文件路径
        return photos.filter(photo => {
            return !photo.includes('__tmp__') &&
                !photo.startsWith('wxfile://') &&
                !photo.includes('127.0.0.1:41900');
        });
    } catch (e) {
        return [];
    }
}
// 10. 删除猫咪（队员、队长权限）
app.delete('/api/miniapp/cats/:id', authenticateToken, async (req, res) => {
    try {
        console.log('========== 删除猫咪 ==========');
        console.log('用户ID:', req.userId);
        console.log('用户角色:', req.userRole);
        console.log('要删除的猫咪ID:', req.params.id);

        const pool = require('./config/database');
        const catId = req.params.id;

        // 检查权限：必须是队员或队长
        const [user] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [req.userId]
        );

        if (user.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '用户不存在'
            });
        }

        const userRole = user[0].role;
        if (userRole !== 'team_member' && userRole !== 'team_leader' && userRole !== 'admin') {
            console.log('权限不足，需要队员或队长权限');
            return res.status(403).json({
                code: 403,
                message: '需要队员或队长权限'
            });
        }

        // 先检查猫咪是否存在
        const [cat] = await pool.execute(
            'SELECT * FROM cats WHERE id = ? AND is_active = TRUE',
            [catId]
        );

        if (cat.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '猫咪不存在或已被删除'
            });
        }

        // 如果是队员，检查是否是创建者或可以编辑
        if (userRole === 'team_member') {
            // 队员只能编辑自己创建的猫咪
            const [createdCat] = await pool.execute(
                'SELECT created_by FROM cats WHERE id = ?',
                [catId]
            );

            if (createdCat.length > 0 && createdCat[0].created_by !== req.userId) {
                console.log('队员只能编辑自己创建的猫咪');
                return res.status(403).json({
                    code: 403,
                    message: '只能编辑自己创建的猫咪'
                });
            }
        }

        // 删除猫咪（软删除）
        const [result] = await pool.execute(
            'UPDATE cats SET is_active = FALSE, updated_by = ?, updated_at = NOW() WHERE id = ?',
            [req.userId, catId]
        );

        console.log('猫咪软删除成功，影响行数:', result.affectedRows);

        if (result.affectedRows > 0) {
            res.status(200).json({
                code: 200,
                message: '猫咪删除成功'
            });
        } else {
            res.status(400).json({
                code: 400,
                message: '猫咪删除失败'
            });
        }

    } catch (error) {
        console.error('删除猫咪错误:', error);
        res.status(500).json({
            code: 500,
            message: '删除猫咪失败'
        });
    }
});

// 10. 小程序编辑猫咪（队员和队长权限）
// 10. 小程序编辑猫咪（队员和队长权限）
app.put('/api/miniapp/cats/:id', authenticateToken, async (req, res) => {
    try {
        const catId = req.params.id;
        console.log('========== 编辑猫咪 ==========');
        console.log('用户ID:', req.userId, '猫咪ID:', catId);
        console.log('请求数据:', req.body);

        const pool = require('./config/database');

        // 检查权限：必须是队员或队长
        const [user] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [req.userId]
        );

        if (user.length === 0 || !['team_member', 'team_leader'].includes(user[0].role)) {
            console.log('权限不足，需要队员或队长权限');
            return res.status(403).json({
                code: 403,
                message: '需要队员或队长权限'
            });
        }

        const {
            name, gender, age, color, health_status, personality,
            sterilization_status, vaccination_status, location,
            current_status, description, adoption_status, photos, avatar_url
        } = req.body;

        // 🔥 修复：处理照片数据
        let photosJson = null;
        if (photos !== undefined) {
            try {
                if (Array.isArray(photos)) {
                    photosJson = JSON.stringify(photos);
                } else if (typeof photos === 'string') {
                    // 尝试解析
                    try {
                        const parsed = JSON.parse(photos);
                        photosJson = JSON.stringify(Array.isArray(parsed) ? parsed : [parsed]);
                    } catch (e) {
                        photosJson = photos;
                    }
                } else {
                    photosJson = JSON.stringify([]);
                }
            } catch (e) {
                console.error('照片数据处理错误:', e);
                photosJson = JSON.stringify([]);
            }
        }

        // 构建更新语句
        const updateFields = [];
        const updateValues = [];

        if (name !== undefined) { updateFields.push('name = ?'); updateValues.push(name); }
        if (gender !== undefined) { updateFields.push('gender = ?'); updateValues.push(gender); }
        if (age !== undefined) { updateFields.push('age = ?'); updateValues.push(age); }
        if (color !== undefined) { updateFields.push('color = ?'); updateValues.push(color); }
        if (health_status !== undefined) { updateFields.push('health_status = ?'); updateValues.push(health_status); }
        if (personality !== undefined) { updateFields.push('personality = ?'); updateValues.push(personality); }
        if (sterilization_status !== undefined) { updateFields.push('sterilization_status = ?'); updateValues.push(sterilization_status); }
        if (vaccination_status !== undefined) { updateFields.push('vaccination_status = ?'); updateValues.push(vaccination_status); }
        if (location !== undefined) { updateFields.push('location = ?'); updateValues.push(location); }
        if (current_status !== undefined) { updateFields.push('current_status = ?'); updateValues.push(current_status); }
        if (description !== undefined) { updateFields.push('description = ?'); updateValues.push(description); }
        if (adoption_status !== undefined) { updateFields.push('adoption_status = ?'); updateValues.push(adoption_status); }
        if (photosJson !== null) { updateFields.push('photos = ?'); updateValues.push(photosJson); }
        if (avatar_url !== undefined) { updateFields.push('avatar_url = ?'); updateValues.push(avatar_url); }

        // 总是更新updated_by和updated_at
        updateFields.push('updated_by = ?', 'updated_at = CURRENT_TIMESTAMP');
        updateValues.push(req.userId);

        if (updateFields.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '没有要更新的字段'
            });
        }

        updateValues.push(catId);

        const [result] = await pool.execute(
            `UPDATE cats SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        console.log(`更新猫咪 ${catId} 成功，影响行数:`, result.affectedRows);

        res.json({
            code: 200,
            message: '更新猫咪信息成功'
        });
    } catch (error) {
        console.error('更新猫咪错误:', error);
        res.status(500).json({
            code: 500,
            message: '更新猫咪信息失败'
        });
    }
});
// ==================== 救助申请相关接口 ====================

// 11. 小程序创建救助申请
app.post('/api/miniapp/rescue-applications', authenticateToken, async (req, res) => {
    try {
        console.log('========== 创建救助申请 ==========');
        console.log('用户ID:', req.userId);
        console.log('请求数据:', req.body);

        const pool = require('./config/database');

        const {
            cat_name, cat_description, location, situation,
            urgency_level, photos
        } = req.body;

        if (!cat_name || !location || !situation) {
            return res.status(400).json({
                code: 400,
                message: '请填写必填信息'
            });
        }

        const [result] = await pool.execute(
            `INSERT INTO rescue_applications (
        user_id, cat_name, cat_description, location, situation,
        photos, urgency_level, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', NOW(), NOW())`,
            [
                req.userId,
                cat_name,
                cat_description || null,
                location,
                situation,
                photos || '[]',
                urgency_level || 'medium'
            ]
        );

        console.log('救助申请创建成功，ID:', result.insertId);

        res.setHeader('Content-Type', 'application/json');
        res.status(201).json({
            code: 200,
            message: '救助申请提交成功',
            data: {
                id: result.insertId
            }
        });
    } catch (error) {
        console.error('提交救助申请错误:', error);
        res.status(500).json({
            code: 500,
            message: '提交失败'
        });
    }
});

// 12. 小程序获取救助申请列表
app.get('/api/miniapp/rescue-applications', authenticateToken, async (req, res) => {
    try {
        console.log('========== 获取救助申请列表 ==========');
        console.log('用户ID:', req.userId);
        console.log('查询参数:', req.query);

        const pool = require('./config/database');

        let query = `SELECT ra.*, u.real_name as user_name
                 FROM rescue_applications ra
                 LEFT JOIN users u ON ra.user_id = u.id
                 WHERE ra.user_id = ?`;
        const params = [req.userId];

        // 状态筛选
        if (req.query.status) {
            query += ' AND ra.status = ?';
            params.push(req.query.status);
        }

        query += ' ORDER BY ra.created_at DESC';

        console.log('执行SQL:', query);
        console.log('参数:', params);

        const [applications] = await pool.execute(query, params);
        console.log(`获取到 ${applications.length} 条救助申请`);

        // 解析照片JSON
        applications.forEach(app => {
            if (app.photos) {
                try {
                    app.photos = JSON.parse(app.photos);
                } catch (e) {
                    app.photos = [];
                }
            }
        });

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: 'success',
            data: {
                list: applications
            }
        });
    } catch (error) {
        console.error('获取救助申请列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取失败'
        });
    }
});

// 13. 小程序获取救助申请详情
app.get('/api/miniapp/rescue-applications/:id', authenticateToken, async (req, res) => {
    try {
        const appId = req.params.id;
        console.log('========== 获取救助申请详情 ==========');
        console.log('用户ID:', req.userId, '申请ID:', appId);

        const pool = require('./config/database');

        const [applications] = await pool.execute(
            `SELECT ra.*, u.real_name as user_name, u.phone as reporter_phone
       FROM rescue_applications ra
       LEFT JOIN users u ON ra.user_id = u.id
       WHERE ra.id = ? AND ra.user_id = ?`,
            [appId, req.userId]
        );

        if (applications.length === 0) {
            console.log('救助申请不存在或无权限访问');
            return res.status(404).json({
                code: 404,
                message: '救助申请不存在'
            });
        }

        const application = applications[0];
        console.log('找到救助申请:', application.cat_name);

        // 解析照片JSON
        if (application.photos) {
            try {
                application.photos = JSON.parse(application.photos);
            } catch (e) {
                application.photos = [];
            }
        }

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: 'success',
            data: application
        });
    } catch (error) {
        console.error('获取救助申请详情错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取详情失败'
        });
    }
});
// 14. 管理员/队长查看所有救助申请 - 修复版
// 14. 队长查看所有救助申请（用于分配任务）
// 队长查看所有救助申请（用于分配任务）
app.get('/api/miniapp/rescue-applications/all', authenticateToken, async (req, res) => {
    try {
        console.log('========== [DEBUG] 队长接口被调用 ==========');
        console.log('完整URL:', req.originalUrl);
        console.log('基础URL:', req.baseUrl);
        console.log('路径:', req.path);
        console.log('用户ID:', req.userId);
        console.log('用户角色:', req.userRole);
        console.log('查询参数:', req.query);

        // 检查是否有认证信息
        if (!req.userId) {
            console.log('❌ 错误: 未认证用户');
            return res.status(401).json({
                code: 401,
                message: '用户未认证'
            });
        }

        const pool = require('./config/database');

        // 检查用户权限 - 必须是队长或管理员
        const [userRows] = await pool.execute(
            'SELECT id, role, real_name FROM users WHERE id = ?',
            [req.userId]
        );

        if (userRows.length === 0) {
            console.log('❌ 错误: 数据库中没有找到用户');
            return res.status(401).json({
                code: 401,
                message: '用户不存在'
            });
        }

        const user = userRows[0];
        const allowedRoles = ['team_leader', 'admin'];

        if (!allowedRoles.includes(user.role)) {
            console.log('❌ 错误: 用户权限不足，角色:', user.role);
            return res.status(403).json({
                code: 403,
                message: '需要队长或管理员权限，当前角色：' + user.role
            });
        }

        console.log('✅ 权限验证通过:', user.real_name, '-', user.role);

        // 队长可以查看所有申请
        let query = `SELECT ra.*, 
                    u.real_name as user_name,
                    u.phone as user_phone
                 FROM rescue_applications ra
                 LEFT JOIN users u ON ra.user_id = u.id
                 WHERE 1=1`;
        const params = [];

        // 状态筛选
        if (req.query.status) {
            query += ' AND ra.status = ?';
            params.push(req.query.status);
        }

        // 搜索筛选
        if (req.query.search) {
            query += ' AND (ra.cat_name LIKE ? OR ra.location LIKE ? OR u.real_name LIKE ?)';
            const searchTerm = `%${req.query.search}%`;
            params.push(searchTerm, searchTerm, searchTerm);
        }

        // 分页
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;

        // 获取总数
        let countQuery = `SELECT COUNT(*) as total FROM rescue_applications ra
                         LEFT JOIN users u ON ra.user_id = u.id
                         WHERE 1=1`;
        const countParams = [];

        if (req.query.status) {
            countQuery += ' AND ra.status = ?';
            countParams.push(req.query.status);
        }

        if (req.query.search) {
            countQuery += ' AND (ra.cat_name LIKE ? OR ra.location LIKE ? OR u.real_name LIKE ?)';
            const searchTerm = `%${req.query.search}%`;
            countParams.push(searchTerm, searchTerm, searchTerm);
        }

        console.log('📊 总数查询SQL:', countQuery);
        console.log('📊 总数查询参数:', countParams);

        let total = 0;
        try {
            const [countResult] = await pool.execute(countQuery, countParams);
            total = countResult[0]?.total || 0;
        } catch (dbError) {
            console.error('❌ 数据库查询总数错误:', dbError);
        }

        // 排序和分页
        query += ' ORDER BY ra.urgency_level DESC, ra.created_at DESC';

        if (limit > 0) {
            query += ' LIMIT ? OFFSET ?';
            params.push(limit, offset);
        }

        console.log('📊 数据查询SQL:', query);
        console.log('📊 数据查询参数:', params);

        let applications = [];
        try {
            const [rows] = await pool.execute(query, params);
            applications = rows || [];
        } catch (dbError) {
            console.error('❌ 数据库查询数据错误:', dbError);
        }

        console.log(`✅ 获取到 ${applications.length} 条救助申请，总数: ${total}`);

        // 处理数据
        const processedApplications = applications.map(app => {
            // 解析照片
            if (app.photos && typeof app.photos === 'string') {
                try {
                    app.photos = JSON.parse(app.photos);
                } catch (e) {
                    app.photos = [];
                }
            } else {
                app.photos = app.photos || [];
            }

            return app;
        });

        console.log('========== [DEBUG] 队长接口执行完成 ==========');

        // 返回格式与普通接口保持一致
        return res.json({
            code: 200,
            message: 'success',
            data: {
                list: processedApplications,
                total: total,
                page: page,
                limit: limit
            }
        });

    } catch (error) {
        console.error('❌ 队长获取救助申请列表错误:', error);
        console.error('❌ 错误堆栈:', error.stack);

        // 返回明确的错误信息
        return res.status(500).json({
            code: 500,
            message: '服务器内部错误',
            error: error.message
        });
    }
});
// 后端 API - 分配救助申请并创建任务
app.put('/api/miniapp/rescue-applications/:id/assign', authenticateToken, async (req, res) => {
    try {
        const rescueId = req.params.id;
        const userId = req.userId;
        const {
            assigned_to,
            status = 'assigned',
            task_title,
            task_type = 'rescue',
            priority = 'medium',
            due_date
        } = req.body;

        console.log('========== 分配救助申请 ==========');
        console.log('分配者ID:', userId, '救助ID:', rescueId);
        console.log('任务参数:', { assigned_to, task_title, task_type, priority, due_date });

        const pool = require('./config/database');

        // 1. 验证权限 - 只有队长/管理员可以分配
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            return res.status(401).json({
                code: 401,
                message: '用户不存在'
            });
        }

        const userRole = users[0].role;
        const allowedRoles = ['team_leader', 'admin'];

        if (!allowedRoles.includes(userRole)) {
            return res.status(403).json({
                code: 403,
                message: '只有队长或管理员可以分配任务'
            });
        }

        // 2. 检查救助申请是否存在
        const [rescues] = await pool.execute(
            'SELECT * FROM rescue_applications WHERE id = ?',
            [rescueId]
        );

        if (rescues.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '救助申请不存在'
            });
        }

        const rescue = rescues[0];

        // 3. 检查队员是否存在
        const [members] = await pool.execute(
            'SELECT id, role FROM users WHERE id = ?',
            [assigned_to]
        );

        if (members.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '指定的队员不存在'
            });
        }

        const member = members[0];
        if (member.role !== 'team_member') {
            return res.status(400).json({
                code: 400,
                message: '只能将任务分配给队员'
            });
        }

        // 4. 开始事务 - 更新救助申请和创建任务
        const connection = await pool.getConnection();
        await connection.beginTransaction();

        try {
            // 4.1 更新救助申请状态
            await connection.execute(
                `UPDATE rescue_applications 
                 SET status = ?, assigned_to = ?, updated_at = NOW()
                 WHERE id = ?`,
                [status, assigned_to, rescueId]
            );

            // 4.2 创建任务
            const taskData = {
                title: task_title || `救助${rescue.cat_name || '猫咪'}`,
                description: rescue.situation,
                status: 'pending',
                priority: priority,
                assigned_by: userId,
                assigned_to: assigned_to,
                due_date: due_date ? new Date(due_date) : null,
                rescue_id: rescueId,
                cat_id: rescue.cat_id,
                type: task_type,
                created_at: new Date(),
                updated_at: new Date()
            };

            const [taskResult] = await connection.execute(
                `INSERT INTO tasks 
                 (title, description, status, priority, assigned_by, assigned_to, 
                  due_date, rescue_id, cat_id, type, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    taskData.title,
                    taskData.description,
                    taskData.status,
                    taskData.priority,
                    taskData.assigned_by,
                    taskData.assigned_to,
                    taskData.due_date,
                    taskData.rescue_id,
                    taskData.cat_id,
                    taskData.type,
                    taskData.created_at,
                    taskData.updated_at
                ]
            );

            const taskId = taskResult.insertId;

            // 4.3 将任务ID关联到救助申请
            await connection.execute(
                `UPDATE rescue_applications 
                 SET task_id = ?
                 WHERE id = ?`,
                [taskId, rescueId]
            );

            // 4.4 提交事务
            await connection.commit();

            // 5. 获取完整信息返回
            const [finalResult] = await connection.execute(
                `SELECT 
                    ra.*,
                    t.id as task_id,
                    t.title as task_title,
                    t.status as task_status,
                    t.priority as task_priority,
                    t.due_date as task_due_date,
                    t.created_at as task_created_at,
                    u1.real_name as assigned_by_name,
                    u2.real_name as assigned_to_name,
                    u3.real_name as user_name
                 FROM rescue_applications ra
                 LEFT JOIN tasks t ON ra.task_id = t.id
                 LEFT JOIN users u1 ON ra.assigned_by = u1.id
                 LEFT JOIN users u2 ON ra.assigned_to = u2.id
                 LEFT JOIN users u3 ON ra.user_id = u3.id
                 WHERE ra.id = ?`,
                [rescueId]
            );

            const finalRescue = finalResult[0];

            // 解析照片
            if (finalRescue.photos && typeof finalRescue.photos === 'string') {
                try {
                    finalRescue.photos = JSON.parse(finalRescue.photos);
                } catch (e) {
                    finalRescue.photos = [];
                }
            }

            console.log('✅ 分配成功，任务ID:', taskId);

            res.json({
                code: 200,
                message: '分配成功',
                data: finalRescue
            });

        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

    } catch (error) {
        console.error('❌ 分配救助申请错误:', error);
        res.status(500).json({
            code: 500,
            message: '分配失败',
            error: error.message
        });
    }
});

// ==================== 领养申请相关接口 ====================

// 修改提交领养申请的接口 - 添加详细错误日志
app.post('/api/miniapp/adoption-applications', authenticateToken, async (req, res) => {
    console.log('========== 收到领养申请请求 ==========');
    console.log('请求时间:', new Date().toISOString());

    let connection;
    try {
        const userId = req.userId;
        const { cat_id, application_text, living_conditions, experience, proof_photos } = req.body;

        console.log('请求用户ID:', userId);
        console.log('请求体:', JSON.stringify(req.body, null, 2));

        // 基本验证
        if (!cat_id) {
            console.error('错误: 缺少猫咪ID');
            return res.status(400).json({
                code: 400,
                message: '请选择要领养的猫咪'
            });
        }

        console.log('导入数据库模块...');
        const pool = require('./config/database');

        // 获取数据库连接
        console.log('获取数据库连接...');
        connection = await pool.getConnection();

        console.log('数据库连接成功，开始验证猫咪信息...');

        // 检查猫咪是否存在
        const [cats] = await connection.execute(
            'SELECT id, name, adoption_status FROM cats WHERE id = ?',
            [cat_id]
        );

        console.log('猫咪查询结果:', cats);

        if (cats.length === 0) {
            await connection.release();
            console.error('猫咪不存在，ID:', cat_id);
            return res.status(404).json({
                code: 404,
                message: '猫咪不存在'
            });
        }

        const cat = cats[0];
        console.log('猫咪信息:', cat);

        // 检查猫咪是否可领养
        if (cat.adoption_status !== 'available') {
            await connection.release();
            console.error('猫咪不可领养，当前状态:', cat.adoption_status);
            return res.status(400).json({
                code: 400,
                message: `猫咪"${cat.name}"当前状态为"${cat.adoption_status}"，不可领养`
            });
        }

        console.log('检查用户待审核申请...');
        // 检查用户是否已有待审核的申请
        const [existingApplications] = await connection.execute(
            'SELECT id, cat_id, status FROM adoption_applications WHERE user_id = ? AND status IN (?, ?)',
            [userId, 'pending', 'reviewing']
        );

        console.log('用户待审核申请:', existingApplications);

        if (existingApplications.length > 0) {
            await connection.release();
            return res.status(400).json({
                code: 400,
                message: '您已有待审核的申请，请等待审核完成'
            });
        }

        console.log('开始事务...');
        // 开始事务
        await connection.beginTransaction();

        try {
            console.log('准备插入领养申请记录...');
            // 处理证明材料照片
            let proofPhotosJson = '[]';
            if (proof_photos && Array.isArray(proof_photos)) {
                proofPhotosJson = JSON.stringify(proof_photos);
            }

            // 插入申请记录
            const insertSql = `INSERT INTO adoption_applications 
                (user_id, cat_id, application_text, living_conditions, experience, proof_photos, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, 'pending', NOW(), NOW())`;

            const params = [
                userId,
                cat_id,
                application_text || '',
                living_conditions || '',
                experience || '',
                proofPhotosJson
            ];

            console.log('执行SQL:', insertSql);
            console.log('参数:', params);

            const [result] = await connection.execute(insertSql, params);
            const applicationId = result.insertId;

            console.log('✅ 领养申请插入成功，ID:', applicationId);

            // 更新猫咪状态
            console.log('更新猫咪状态...');
            await connection.execute(
                'UPDATE cats SET adoption_status = ?, updated_at = NOW() WHERE id = ?',
                ['pending', cat_id]
            );

            console.log('✅ 猫咪状态更新成功');

            // 提交事务
            await connection.commit();
            console.log('✅ 事务提交成功');

            // 返回成功响应
            res.status(201).json({
                code: 200,
                message: '领养申请提交成功，请等待审核',
                data: {
                    application_id: applicationId,
                    cat_id: cat_id,
                    cat_name: cat.name
                }
            });

            console.log('✅ 响应发送成功');

        } catch (transactionError) {
            // 回滚事务
            if (connection) {
                await connection.rollback();
                console.error('事务回滚:', transactionError);
            }
            throw transactionError;
        }

    } catch (error) {
        console.error('❌ 领养申请处理失败:');
        console.error('错误名称:', error.name);
        console.error('错误信息:', error.message);
        console.error('错误代码:', error.code);
        console.error('错误堆栈:', error.stack);

        // 检查是否是数据库连接错误
        if (error.code === 'ER_DUP_ENTRY') {
            console.error('数据库重复条目错误');
        } else if (error.code === 'ER_NO_SUCH_TABLE') {
            console.error('数据库表不存在');
        } else if (error.code === 'ER_PARSE_ERROR') {
            console.error('SQL语法错误');
        }

        // 释放连接
        if (connection) {
            try {
                await connection.release();
            } catch (releaseError) {
                console.error('释放数据库连接失败:', releaseError);
            }
        }

        res.status(500).json({
            code: 500,
            message: '提交申请失败，请稍后重试'
        });
    } finally {
        console.log('========== 请求处理结束 ==========\n');
    }
});
// 16. 小程序获取领养申请详情
// 修复后的详情接口
app.get('/api/miniapp/adoption-applications/:id', authenticateToken, async (req, res) => {
    try {
        const appId = req.params.id;
        const userId = req.userId;

        console.log('========== 获取领养申请详情 ==========');
        console.log('请求用户ID:', userId, '申请ID:', appId);

        const pool = require('./config/database');

        // 先获取用户角色
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            console.log('用户不存在');
            return res.status(404).json({
                code: 404,
                message: '用户不存在'
            });
        }

        const userRole = users[0].role;
        console.log('用户角色:', userRole);

        let query = '';
        let params = [];

        // 根据角色构建不同的查询条件
        if (userRole === 'team_leader' || userRole === 'admin') {
            // 队长/管理员可以查看所有申请
            query = `SELECT aa.*, c.name as cat_name, c.color, c.avatar_url as cat_avatar,
                            c.description as cat_description, c.health_status,
                            u.real_name as reviewer_name, u2.real_name as user_name,
                            u2.phone as user_phone
                     FROM adoption_applications aa
                     LEFT JOIN cats c ON aa.cat_id = c.id
                     LEFT JOIN users u ON aa.reviewed_by = u.id
                     LEFT JOIN users u2 ON aa.user_id = u2.id
                     WHERE aa.id = ?`;
            params = [appId];
        } else {
            // 普通用户只能查看自己的申请
            query = `SELECT aa.*, c.name as cat_name, c.color, c.avatar_url as cat_avatar,
                            c.description as cat_description, c.health_status,
                            u.real_name as reviewer_name
                     FROM adoption_applications aa
                     LEFT JOIN cats c ON aa.cat_id = c.id
                     LEFT JOIN users u ON aa.reviewed_by = u.id
                     WHERE aa.id = ? AND aa.user_id = ?`;
            params = [appId, userId];
        }

        console.log('执行查询SQL:', query);
        console.log('参数:', params);

        const [applications] = await pool.execute(query, params);

        if (applications.length === 0) {
            console.log('未找到领养申请');
            return res.status(404).json({
                code: 404,
                message: userRole === 'team_leader' ? '领养申请不存在' : '没有权限查看该申请'
            });
        }

        const application = applications[0];
        console.log('找到领养申请:', application.cat_name);

        // 解析照片JSON
        if (application.proof_photos) {
            try {
                application.proof_photos = JSON.parse(application.proof_photos);
                console.log('解析照片成功，数量:', application.proof_photos.length);
            } catch (e) {
                console.error('解析照片失败:', e);
                application.proof_photos = [];
            }
        }

        // 格式化时间
        if (application.created_at) {
            application.created_at_formatted = new Date(application.created_at).toLocaleString('zh-CN');
        }
        if (application.review_date) {
            application.review_date_formatted = new Date(application.review_date).toLocaleString('zh-CN');
        }

        res.json({
            code: 200,
            message: '获取成功',
            data: application
        });

    } catch (error) {
        console.error('获取领养申请详情错误:', error);
        console.error('错误堆栈:', error.stack);
        res.status(500).json({
            code: 500,
            message: '获取详情失败: ' + error.message
        });
    }
});
// 队长/管理员获取领养申请列表（带审核权限）
app.get('/api/miniapp/adoption-applications/review', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const { page = 1, page_size = 10, status } = req.query;
        const offset = (page - 1) * page_size;

        console.log('========== 队长获取领养申请列表 ==========');
        console.log('队长ID:', userId, '状态:', status, '页码:', page);

        const pool = require('./config/database');

        // 检查用户是否为队长或管理员
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0 || (users[0].role !== 'team_leader' && users[0].role !== 'admin')) {
            console.log('用户权限不足:', users[0]?.role);
            return res.status(403).json({
                code: 403,
                message: '需要队长或管理员权限'
            });
        }

        let query = `SELECT aa.*, 
                     c.name as cat_name, 
                     c.avatar_url as cat_avatar,
                     u.real_name as user_name,
                     u.phone as user_phone
               FROM adoption_applications aa
               LEFT JOIN cats c ON aa.cat_id = c.id
               LEFT JOIN users u ON aa.user_id = u.id
               WHERE 1=1`;

        const params = [];

        // 状态筛选
        if (status && status !== 'all') {
            query += ' AND aa.status = ?';
            params.push(status);
        }

        // 总数查询
        const countQuery = query.replace(/SELECT aa\.\*.*FROM/, 'SELECT COUNT(*) as total FROM');
        const [countResult] = await pool.execute(countQuery, params);
        const total = countResult[0]?.total || 0;

        // 分页查询
        query += ' ORDER BY aa.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(page_size), offset);

        console.log('执行SQL:', query);
        console.log('参数:', params);

        const [applications] = await pool.execute(query, params);
        console.log(`获取到 ${applications.length} 条申请，总计 ${total} 条`);

        // 解析证明材料照片
        applications.forEach(app => {
            if (app.proof_photos) {
                try {
                    app.proof_photos = JSON.parse(app.proof_photos);
                } catch (e) {
                    console.error('解析证明材料失败:', e);
                    app.proof_photos = [];
                }
            }
        });

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: 'success',
            data: {
                list: applications,
                total: total,
                page: parseInt(page),
                page_size: parseInt(page_size)
            }
        });
    } catch (error) {
        console.error('获取领养申请列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取领养申请列表失败'
        });
    }
});

// 开始审核领养申请
app.post('/api/miniapp/adoption-applications/:id/start-review', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const applicationId = req.params.id;

        console.log('========== 开始审核领养申请 ==========');
        console.log('审核人ID:', userId, '申请ID:', applicationId);

        const pool = require('./config/database');

        // 检查权限
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0 || (users[0].role !== 'team_leader' && users[0].role !== 'admin')) {
            return res.status(403).json({
                code: 403,
                message: '需要队长或管理员权限'
            });
        }

        // 检查申请状态
        const [applications] = await pool.execute(
            'SELECT status FROM adoption_applications WHERE id = ?',
            [applicationId]
        );

        if (applications.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '领养申请不存在'
            });
        }

        if (applications[0].status !== 'pending') {
            return res.status(400).json({
                code: 400,
                message: '该申请当前状态不可开始审核'
            });
        }

        // 开始审核
        const [result] = await pool.execute(
            `UPDATE adoption_applications 
             SET status = 'reviewing', 
                 reviewed_by = ?,
                 updated_at = NOW()
             WHERE id = ?`,
            [userId, applicationId]
        );

        if (result.affectedRows > 0) {
            console.log('开始审核成功');

            // 更新猫咪状态
            await pool.execute(
                'UPDATE cats SET adoption_status = ? WHERE id IN (SELECT cat_id FROM adoption_applications WHERE id = ?)',
                ['pending', applicationId]
            );

            res.setHeader('Content-Type', 'application/json');
            res.json({
                code: 200,
                message: '开始审核成功'
            });
        } else {
            throw new Error('更新失败');
        }
    } catch (error) {
        console.error('开始审核错误:', error);
        res.status(500).json({
            code: 500,
            message: '开始审核失败'
        });
    }
});

// 批准领养申请
app.post('/api/miniapp/adoption-applications/:id/approve', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const applicationId = req.params.id;
        const { review_feedback } = req.body;

        console.log('========== 批准领养申请 ==========');
        console.log('审核人ID:', userId, '申请ID:', applicationId);

        const pool = require('./config/database');

        // 检查权限
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0 || (users[0].role !== 'team_leader' && users[0].role !== 'admin')) {
            return res.status(403).json({
                code: 403,
                message: '需要队长或管理员权限'
            });
        }

        // 检查申请状态
        const [applications] = await pool.execute(
            'SELECT status, cat_id FROM adoption_applications WHERE id = ?',
            [applicationId]
        );

        if (applications.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '领养申请不存在'
            });
        }

        if (applications[0].status !== 'reviewing') {
            return res.status(400).json({
                code: 400,
                message: '该申请当前状态不可批准'
            });
        }

        // 批准申请
        const [result] = await pool.execute(
            `UPDATE adoption_applications 
             SET status = 'approved', 
                 reviewed_by = ?,
                 review_feedback = ?,
                 review_date = NOW(),
                 updated_at = NOW()
             WHERE id = ?`,
            [userId, review_feedback || '审核通过', applicationId]
        );

        if (result.affectedRows > 0) {
            console.log('批准申请成功');

            const catId = applications[0].cat_id;

            // 更新猫咪状态为"已领养"并标记为不可领养
            await pool.execute(
                'UPDATE cats SET current_status = ?, adoption_status = ?, updated_at = NOW() WHERE id = ?',
                ['adopted', 'not_available', catId]
            );

            // 拒绝该猫咪的其他待处理申请
            await pool.execute(
                `UPDATE adoption_applications 
                 SET status = 'rejected', 
                     review_feedback = '该猫咪已被其他用户领养',
                     reviewed_by = ?,
                     review_date = NOW(),
                     updated_at = NOW()
                 WHERE cat_id = ? 
                 AND id != ? 
                 AND status IN ('pending', 'reviewing')`,
                [userId, catId, applicationId]
            );

            res.setHeader('Content-Type', 'application/json');
            res.json({
                code: 200,
                message: '批准成功',
                data: {
                    cat_id: catId
                }
            });
        } else {
            throw new Error('更新失败');
        }
    } catch (error) {
        console.error('批准申请错误:', error);
        res.status(500).json({
            code: 500,
            message: '批准失败'
        });
    }
});

// ==================== 领养跟踪 API ====================

// 获取领养反馈列表（包含超期未交的）
// ==================== 队长视角：领养反馈管理 ====================
router.get('/adoption-feedbacks', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const { status, search, page = 1, pageSize = 20 } = req.query;
        const offset = (page - 1) * pageSize;
        const limit = parseInt(pageSize);

        console.log('队长获取领养反馈，参数:', { status, search, page, pageSize });

        let query = `SELECT 
            af.id,
            af.adoption_id,
            af.month,
            af.year,
            af.photos,
            af.description,
            af.cat_health,
            af.status,
            af.submitted_at,
            af.reviewed_by,
            af.review_comment,
            aa.cat_id,
            aa.user_id as adopter_id,
            aa.created_at as adoption_date,
            aa.review_date as approved_date,
            c.name as cat_name,
            c.avatar_url as cat_avatar,
            c.color as cat_color,
            c.breed as cat_breed,
            u.real_name as adopter_name,
            u.phone as adopter_phone,
            u.avatar_url as adopter_avatar,
            ru.real_name as reviewer_name,
            DATE_FORMAT(af.submitted_at, '%Y-%m-%d %H:%i:%s') as formatted_date,
            CONCAT(af.year, '年', af.month, '月') as month_display,
            -- 计算领养时长（月）
            TIMESTAMPDIFF(MONTH, COALESCE(aa.review_date, aa.created_at), NOW()) + 1 as months_adopted
        FROM adoption_feedbacks af
        INNER JOIN adoption_applications aa ON af.adoption_id = aa.id
        LEFT JOIN cats c ON aa.cat_id = c.id
        LEFT JOIN users u ON aa.user_id = u.id
        LEFT JOIN users ru ON af.reviewed_by = ru.id
        WHERE aa.status = 'approved'`;

        let countQuery = `SELECT COUNT(*) as total 
                         FROM adoption_feedbacks af
                         INNER JOIN adoption_applications aa ON af.adoption_id = aa.id
                         WHERE aa.status = 'approved'`;

        const params = [];
        const countParams = [];

        // 状态筛选
        if (status && status !== 'all') {
            if (status === 'overdue') {
                // 逾期未交的逻辑需要单独处理
                query = `SELECT 
                    NULL as id,
                    aa.id as adoption_id,
                    aa.cat_id,
                    aa.user_id as adopter_id,
                    aa.created_at as adoption_date,
                    aa.review_date as approved_date,
                    c.name as cat_name,
                    c.avatar_url as cat_avatar,
                    c.color as cat_color,
                    u.real_name as adopter_name,
                    u.phone as adopter_phone,
                    u.avatar_url as adopter_avatar,
                    'overdue' as status,
                    '逾期未提交反馈' as description,
                    TIMESTAMPDIFF(MONTH, COALESCE(aa.review_date, aa.created_at), NOW()) + 1 as months_adopted,
                    CONCAT('已领养', TIMESTAMPDIFF(MONTH, COALESCE(aa.review_date, aa.created_at), NOW()) + 1, '个月') as feedback_cycle
                FROM adoption_applications aa
                LEFT JOIN cats c ON aa.cat_id = c.id
                LEFT JOIN users u ON aa.user_id = u.id
                LEFT JOIN adoption_feedbacks af ON aa.id = af.adoption_id 
                    AND af.year = YEAR(NOW()) 
                    AND af.month = MONTH(NOW())
                WHERE aa.status = 'approved' 
                  AND af.id IS NULL
                  AND DATE_ADD(COALESCE(aa.review_date, aa.created_at), INTERVAL 
                      TIMESTAMPDIFF(MONTH, COALESCE(aa.review_date, aa.created_at), NOW()) MONTH) < NOW()`;
            } else {
                query += ' AND af.status = ?';
                countQuery += ' AND af.status = ?';
                params.push(status);
                countParams.push(status);
            }
        }

        // 搜索功能
        if (search) {
            const searchParam = `%${search}%`;
            const searchCondition = ` AND (c.name LIKE ? OR u.real_name LIKE ? OR u.phone LIKE ?)`;

            query += searchCondition;
            countQuery += searchCondition;

            params.push(searchParam, searchParam, searchParam);
            countParams.push(searchParam, searchParam, searchParam);
        }

        // 获取总数
        const [countResult] = await pool.execute(countQuery, countParams);
        const total = countResult[0]?.total || 0;

        // 非逾期情况的排序和分页
        if (status !== 'overdue') {
            query += ' ORDER BY af.submitted_at DESC';
        } else {
            query += ' ORDER BY aa.review_date DESC';
        }

        query += ' LIMIT ? OFFSET ?';
        params.push(limit, offset);

        console.log('执行查询SQL:', query);
        console.log('查询参数:', params);

        const [feedbacks] = await pool.execute(query, params);

        console.log(`获取到 ${feedbacks.length} 条反馈，总计 ${total} 条`);

        // 处理数据
        feedbacks.forEach(fb => {
            // 解析照片
            if (fb.photos && typeof fb.photos === 'string') {
                try {
                    fb.photos = JSON.parse(fb.photos);
                    if (!Array.isArray(fb.photos)) {
                        fb.photos = [];
                    }
                } catch (e) {
                    console.error('解析照片失败:', e);
                    fb.photos = [];
                }
            } else {
                fb.photos = fb.photos || [];
            }

            // 确保有猫咪信息
            if (!fb.cat_name) fb.cat_name = '未知猫咪';
            if (!fb.adopter_name) fb.adopter_name = '未知用户';
            if (!fb.cat_avatar) fb.cat_avatar = '/images/default-cat.jpg';

            // 格式化领养日期
            if (fb.adoption_date) {
                fb.formatted_adoption_date = formatDate(fb.adoption_date);
            } else if (fb.approved_date) {
                fb.formatted_adoption_date = formatDate(fb.approved_date);
            } else {
                fb.formatted_adoption_date = '-';
            }

            // 计算反馈周期
            fb.feedback_cycle = fb.months_adopted ?
                `第${fb.months_adopted}个月` :
                (fb.month_display || '-');

            // 健康状况显示
            fb.health_status = fb.cat_health ||
                (fb.status === 'overdue' ? '未报告' :
                    fb.status === 'reviewed' ? '已审核' : '待审核');

            // 状态显示
            fb.status_display = {
                'submitted': '待审核',
                'reviewed': '已审核',
                'overdue': '逾期'
            }[fb.status] || '未知';

            // 状态颜色
            fb.status_color = {
                'submitted': '#ff9800',  // 橙色
                'reviewed': '#4caf50',   // 绿色
                'overdue': '#f44336'     // 红色
            }[fb.status] || '#9e9e9e';
        });

        res.json({
            code: 200,
            message: '获取领养反馈成功',
            data: {
                list: feedbacks,
                total: total,
                page: parseInt(page),
                pageSize: parseInt(pageSize)
            }
        });

    } catch (error) {
        console.error('获取领养反馈失败:', error);
        res.status(500).json({
            code: 500,
            message: '服务器错误',
            error: error.message
        });
    }
});

// 辅助函数：格式化日期
function formatDate(dateStr) {
    if (!dateStr) return '-';

    try {
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return '-';

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}`;
    } catch (error) {
        console.error('格式化日期错误:', error);
        return '-';
    }
}
// 获取单个反馈详情
router.get('/adoption-feedbacks/:id', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const feedbackId = req.params.id;

        if (feedbackId === 'null') {
            // 处理超期未交的情况
            return res.json({
                code: 200,
                message: '获取成功',
                data: { status: 'overdue' }
            });
        }

        const [feedbacks] = await pool.execute(
            `SELECT af.*, 
                    aa.cat_id, aa.user_id as adopter_id,
                    u.real_name as adopter_name, u.phone as adopter_phone,
                    c.name as cat_name, c.color,
                    u2.real_name as reviewer_name
             FROM adoption_feedbacks af
             LEFT JOIN adoption_applications aa ON af.adoption_id = aa.id
             LEFT JOIN users u ON aa.user_id = u.id
             LEFT JOIN cats c ON aa.cat_id = c.id
             LEFT JOIN users u2 ON af.reviewed_by = u2.id
             WHERE af.id = ?`,
            [feedbackId]
        );

        if (feedbacks.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '领养反馈不存在'
            });
        }

        const feedback = feedbacks[0];

        // 解析照片JSON
        if (feedback.photos) {
            try {
                feedback.photos = JSON.parse(feedback.photos);
            } catch (e) {
                feedback.photos = [];
            }
        }

        res.json({
            code: 200,
            message: '获取领养反馈详情成功',
            data: feedback
        });
    } catch (error) {
        console.error('获取领养反馈详情失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 审核领养反馈
router.put('/adoption-feedbacks/:id', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const feedbackId = req.params.id;
        const userId = req.user.id;
        const { review_comment } = req.body;

        if (!review_comment) {
            return res.status(400).json({
                code: 400,
                message: '请填写审核意见'
            });
        }

        // 检查反馈是否存在
        const [feedbacks] = await pool.execute(
            'SELECT id FROM adoption_feedbacks WHERE id = ?',
            [feedbackId]
        );

        if (feedbacks.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '领养反馈不存在'
            });
        }

        await pool.execute(
            `UPDATE adoption_feedbacks 
             SET status = 'reviewed', 
                 reviewed_by = ?, 
                 review_comment = ?,
                 reviewed_at = NOW()
             WHERE id = ?`,
            [userId, review_comment, feedbackId]
        );

        res.json({
            code: 200,
            message: '审核成功'
        });
    } catch (error) {
        console.error('审核领养反馈失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// 获取超期未交反馈数量（用于徽章）
router.get('/adoption-feedbacks/overdue/count', authenticateToken, requireTeamLeader, async (req, res) => {
    try {
        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

        const [results] = await pool.execute(
            `SELECT COUNT(*) as count
             FROM adoption_applications aa
             LEFT JOIN adoption_feedbacks af ON aa.id = af.adoption_id
             WHERE aa.status = 'approved' 
               AND aa.created_at < ?
               AND af.id IS NULL`,
            [oneMonthAgo.toISOString().split('T')[0]]
        );

        res.json({
            code: 200,
            message: '获取成功',
            data: {
                count: results[0].count
            }
        });
    } catch (error) {
        console.error('获取超期反馈数量失败:', error);
        res.status(500).json({ code: 500, message: '服务器错误' });
    }
});

// ==================== 领养反馈相关接口 ====================
// 创建领养反馈 - 修正last_feedback_at字段问题
// 创建领养反馈 - 修复版本
app.post('/api/miniapp/adoption-feedbacks', authenticateToken, async (req, res) => {
    console.log('========== [DEBUG] 进入创建反馈接口 ==========');

    let connection;
    try {
        const userId = req.userId;
        const {
            adoption_id,
            feedback_text,
            living_conditions,
            experience,
            proof_photos,
            month,
            weight,
            food_amount
        } = req.body;

        console.log('提交反馈数据:', {
            adoption_id,
            feedback_text_length: feedback_text?.length || 0,
            living_conditions,
            experience,
            proof_photos_count: proof_photos?.length || 0,
            month,
            weight,
            food_amount
        });

        const pool = require('./config/database');
        connection = await pool.getConnection();

        // 验证领养申请
        const [applications] = await connection.execute(
            `SELECT aa.*, c.name as cat_name 
             FROM adoption_applications aa
             LEFT JOIN cats c ON aa.cat_id = c.id
             WHERE aa.id = ? AND aa.user_id = ? AND aa.status = 'approved'`,
            [adoption_id, userId]
        );

        if (applications.length === 0) {
            await connection.release();
            return res.status(403).json({
                code: 403,
                message: '领养记录不存在或未通过审核'
            });
        }

        // 解析月份
        let monthNum = new Date().getMonth() + 1;
        let year = new Date().getFullYear();

        if (month) {
            console.log('月份参数:', month);
            if (typeof month === 'string' && month.includes('-')) {
                const parts = month.split('-');
                if (parts.length === 2) {
                    year = parseInt(parts[0]) || year;
                    monthNum = parseInt(parts[1]) || monthNum;
                }
            } else if (typeof month === 'number') {
                monthNum = month;
            }
        }

        console.log('解析结果 - 年:', year, '月:', monthNum);

        // 检查重复
        const [existing] = await connection.execute(
            'SELECT id FROM adoption_feedbacks WHERE adoption_id = ? AND year = ? AND month = ?',
            [adoption_id, year, monthNum]
        );

        if (existing.length > 0) {
            await connection.release();
            return res.status(400).json({
                code: 400,
                message: `已提交过${year}年${monthNum}月的反馈`
            });
        }

        // 构建描述内容
        let description = feedback_text || '';
        const cat_health = living_conditions || '';

        // 构建附加信息
        let additionalInfo = '';

        // 如果有经验信息
        if (experience) {
            additionalInfo = experience;
        }
        // 如果有体重和饮食量
        else if (weight || food_amount) {
            const parts = [];
            if (weight) parts.push(`体重: ${weight}kg`);
            if (food_amount) parts.push(`饮食量: ${food_amount}g/天`);
            if (parts.length > 0) {
                additionalInfo = parts.join(', ');
            }
        }

        // 将附加信息合并到主描述中
        if (additionalInfo) {
            if (description) {
                description = `${description}\n\n其他信息：${additionalInfo}`;
            } else {
                description = additionalInfo;
            }
        }

        // 如果描述为空，设置默认值
        if (!description.trim()) {
            description = `${year}年${monthNum}月饲养反馈`;
        }

        // 处理照片
        let photosJson = '[]';
        if (proof_photos && Array.isArray(proof_photos)) {
            try {
                photosJson = JSON.stringify(proof_photos);
            } catch (e) {
                console.error('处理照片JSON失败:', e);
                photosJson = '[]';
            }
        }

        console.log('准备插入的数据:', {
            adoption_id,
            user_id: userId,
            month: monthNum,
            year,
            description_length: description.length,
            cat_health_length: cat_health.length
        });

        // 🔥 关键修复：插入反馈数据
        const sql = `
            INSERT INTO adoption_feedbacks 
            (adoption_id, user_id, month, year, photos, description, cat_health, submitted_at, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), 'submitted')
        `;

        console.log('执行的SQL:', sql);

        const [result] = await connection.execute(sql, [
            adoption_id,
            userId,
            monthNum,
            year,
            photosJson,
            description,
            cat_health
        ]);

        const feedbackId = result.insertId;

        console.log('插入成功，反馈ID:', feedbackId);

        // 🔥 修复：删除更新 last_feedback_at 的代码，因为这个字段不存在
        // 直接完成提交流程
        await connection.release();

        console.log('========== 反馈提交成功 ==========');

        res.status(200).json({
            code: 200,
            message: '反馈提交成功',
            data: {
                feedback_id: feedbackId,
                feedback_date: `${year}年${monthNum}月`
            }
        });

    } catch (error) {
        console.error('========== 提交反馈错误 ==========');
        console.error('错误详情:', error);
        console.error('错误堆栈:', error.stack);

        if (connection) {
            try {
                await connection.release();
            } catch (releaseError) {
                console.error('释放连接失败:', releaseError);
            }
        }

        res.status(500).json({
            code: 500,
            message: '提交反馈失败',
            error: error.message,
            sqlError: error.sqlMessage || '无SQL错误信息'
        });
    }
});
// ==================== 用户自己的反馈列表 ====================
app.get('/api/miniapp/my-feedbacks', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const { page = 1, page_size = 10, adoption_id, year, month } = req.query;
        const offset = (page - 1) * page_size;

        console.log('获取用户反馈列表，用户ID:', userId, '参数:', { adoption_id, year, month });

        const pool = require('./config/database');

        let query = `SELECT 
            af.id,
            af.adoption_id,
            af.month,
            af.year,
            af.photos,
            af.description,
            af.cat_health,
            af.status,
            af.submitted_at,
            aa.id as application_id,
            aa.cat_id,
            c.name as cat_name,
            c.avatar_url as cat_avatar,
            c.color as cat_color,
            u.real_name as user_name,
            DATE_FORMAT(af.submitted_at, '%Y-%m-%d %H:%i:%s') as formatted_date,
            CONCAT(af.year, '年', af.month, '月') as month_display
        FROM adoption_feedbacks af
        INNER JOIN adoption_applications aa ON af.adoption_id = aa.id
        LEFT JOIN cats c ON aa.cat_id = c.id
        LEFT JOIN users u ON aa.user_id = u.id
        WHERE aa.user_id = ?`;

        const params = [userId];

        // 筛选条件
        if (adoption_id) {
            query += ' AND af.adoption_id = ?';
            params.push(adoption_id);
        }

        if (year) {
            query += ' AND af.year = ?';
            params.push(parseInt(year));
        }

        if (month) {
            query += ' AND af.month = ?';
            params.push(parseInt(month));
        }

        // 总数查询
        const countQuery = `SELECT COUNT(*) as total FROM (${query.replace('SELECT af.id, af.adoption_id, af.month, af.year, af.photos, af.description, af.cat_health, af.status, af.submitted_at, aa.id as application_id, aa.cat_id, c.name as cat_name, c.avatar_url as cat_avatar, c.color as cat_color, u.real_name as user_name, DATE_FORMAT(af.submitted_at, \'%Y-%m-%d %H:%i:%s\') as formatted_date, CONCAT(af.year, \'年\', af.month, \'月\') as month_display', 'SELECT 1')}) as temp`;

        const [countResult] = await pool.execute(countQuery, params);
        const total = countResult[0]?.total || 0;

        // 分页查询
        query += ' ORDER BY af.year DESC, af.month DESC, af.submitted_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(page_size), offset);

        console.log('执行查询:', query);
        console.log('查询参数:', params);

        const [feedbacks] = await pool.execute(query, params);

        console.log(`获取到 ${feedbacks.length} 条反馈`);

        // 处理数据
        feedbacks.forEach(fb => {
            // 解析照片
            if (fb.photos && typeof fb.photos === 'string') {
                try {
                    fb.photos = JSON.parse(fb.photos);
                    // 确保是数组
                    if (!Array.isArray(fb.photos)) {
                        fb.photos = [];
                    }
                } catch (e) {
                    console.error('解析反馈照片失败:', e);
                    fb.photos = [];
                }
            } else {
                fb.photos = fb.photos || [];
            }

            // 确保有猫咪头像
            if (!fb.cat_avatar || fb.cat_avatar === '') {
                fb.cat_avatar = '/images/default-cat.jpg';
            }

            if (!fb.cat_name) {
                fb.cat_name = '未命名猫咪';
            }

            // 状态显示
            fb.status_display = {
                'submitted': '已提交',
                'reviewed': '已审核'
            }[fb.status] || '已提交';

            // 状态颜色
            fb.status_color = fb.status === 'reviewed' ? '#4CAF50' : '#2196F3';
        });

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: feedbacks,
                total: total,
                page: parseInt(page),
                page_size: parseInt(page_size)
            }
        });

    } catch (error) {
        console.error('获取用户反馈列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取反馈列表失败',
            error: error.message
        });
    }
});

// 获取单个领养申请的反馈列表 - 修复SQL语法
app.get('/api/miniapp/adoption-applications/:id/feedbacks', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const adoptionId = req.params.id;
        const { page = 1, page_size = 10, year, month } = req.query;
        const offset = (page - 1) * page_size;

        console.log('获取领养反馈列表，申请ID:', adoptionId, '用户ID:', userId);

        const pool = require('./config/database');

        // 首先检查领养申请是否存在和权限
        const [applications] = await pool.execute(
            `SELECT aa.*, c.name as cat_name, c.avatar_url as cat_avatar 
             FROM adoption_applications aa
             LEFT JOIN cats c ON aa.cat_id = c.id
             WHERE aa.id = ?`,
            [adoptionId]
        );

        if (applications.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '领养申请不存在'
            });
        }

        const application = applications[0];
        const isOwner = application.user_id === userId;

        // 检查用户角色
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        const userRole = users[0]?.role;
        const isLeader = userRole === 'team_leader' || userRole === 'admin';
        const canView = isOwner || isLeader;

        if (!canView) {
            return res.status(403).json({
                code: 403,
                message: '没有权限查看此反馈'
            });
        }

        // 🔥 修复：使用最简单的SQL查询，避免换行符问题
        let whereClause = 'WHERE adoption_id = ?';
        const params = [adoptionId];

        if (!isLeader) {
            whereClause += ' AND user_id = ?';
            params.push(userId);
        }

        if (year) {
            whereClause += ' AND year = ?';
            params.push(parseInt(year));
        }

        if (month) {
            whereClause += ' AND month = ?';
            params.push(parseInt(month));
        }

        // 🔥 修复：使用单行SQL语句，避免换行符
        const countQuery = `SELECT COUNT(*) as total FROM adoption_feedbacks ${whereClause}`;
        console.log('总数查询SQL:', countQuery);
        console.log('总数查询参数:', params);

        const [countResult] = await pool.execute(countQuery, params);
        const total = countResult[0]?.total || 0;

        // 🔥 修复：简化SELECT语句，只查询必要字段
        const query = `SELECT 
            id,
            adoption_id,
            user_id,
            month,
            year,
            photos,
            description,
            cat_health,
            status,
            submitted_at,
            reviewed_by,
            review_comment
        FROM adoption_feedbacks 
        ${whereClause} 
        ORDER BY year DESC, month DESC 
        LIMIT ? OFFSET ?`;

        const queryParams = [...params, parseInt(page_size), offset];
        console.log('数据查询SQL:', query);
        console.log('数据查询参数:', queryParams);

        const [feedbacks] = await pool.execute(query, queryParams);

        console.log(`获取到 ${feedbacks.length} 条反馈`);

        // 处理数据
        feedbacks.forEach(fb => {
            // 解析照片
            if (fb.photos && typeof fb.photos === 'string') {
                try {
                    fb.photos = JSON.parse(fb.photos);
                    if (!Array.isArray(fb.photos)) {
                        fb.photos = [];
                    }
                } catch (e) {
                    console.error('解析反馈照片失败:', e);
                    fb.photos = [];
                }
            } else {
                fb.photos = fb.photos || [];
            }

            // 格式化时间
            if (fb.submitted_at) {
                fb.formatted_date = new Date(fb.submitted_at).toLocaleString('zh-CN');
                fb.month_display = `${fb.year}年${fb.month}月`;
            }

            // 状态显示
            fb.status_display = {
                'submitted': '已提交',
                'reviewed': '已审核'
            }[fb.status] || '已提交';

            // 状态颜色
            fb.status_color = fb.status === 'reviewed' ? '#4CAF50' : '#2196F3';

            // 如果有审核信息
            fb.has_review = !!(fb.reviewed_by && fb.review_comment);
        });

        // 添加猫咪信息到响应中
        const responseData = {
            feedbacks: {
                list: feedbacks,
                total: total,
                page: parseInt(page),
                page_size: parseInt(page_size)
            },
            adoption_info: {
                id: application.id,
                cat_id: application.cat_id,
                cat_name: application.cat_name || '未命名猫咪',
                cat_avatar: application.cat_avatar || '/images/default-cat.jpg',
                user_id: application.user_id,
                status: application.status,
                approved_at: application.review_date || application.created_at
            }
        };

        res.json({
            code: 200,
            message: 'success',
            data: responseData
        });

    } catch (error) {
        console.error('获取反馈列表错误:', error);
        console.error('错误堆栈:', error.stack);
        console.error('完整SQL错误:', error.sql);

        res.status(500).json({
            code: 500,
            message: '获取反馈列表失败',
            error: error.message,
            sqlError: error.sqlMessage || '无SQL错误信息'
        });
    }
});
// ==================== 用户反馈统计 ====================
app.get('/api/miniapp/my-feedbacks/stats', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;

        console.log('获取用户反馈统计，用户ID:', userId);

        const pool = require('./config/database');

        // 获取总的反馈数量
        const [totalResult] = await pool.execute(
            `SELECT COUNT(*) as total 
             FROM adoption_feedbacks af
             INNER JOIN adoption_applications aa ON af.adoption_id = aa.id
             WHERE aa.user_id = ?`,
            [userId]
        );

        // 获取按状态统计
        const [statusResult] = await pool.execute(
            `SELECT af.status, COUNT(*) as count
             FROM adoption_feedbacks af
             INNER JOIN adoption_applications aa ON af.adoption_id = aa.id
             WHERE aa.user_id = ?
             GROUP BY af.status`,
            [userId]
        );

        // 获取按月份统计
        const [monthlyResult] = await pool.execute(
            `SELECT af.year, af.month, COUNT(*) as count
             FROM adoption_feedbacks af
             INNER JOIN adoption_applications aa ON af.adoption_id = aa.id
             WHERE aa.user_id = ?
             GROUP BY af.year, af.month
             ORDER BY af.year DESC, af.month DESC
             LIMIT 12`,
            [userId]
        );

        // 获取领养申请数量
        const [adoptionsResult] = await pool.execute(
            `SELECT COUNT(*) as total_adoptions
             FROM adoption_applications
             WHERE user_id = ? AND status = 'approved'`,
            [userId]
        );

        const stats = {
            total_feedbacks: totalResult[0]?.total || 0,
            total_adoptions: adoptionsResult[0]?.total_adoptions || 0,
            by_status: {},
            by_month: monthlyResult.map(row => ({
                year: row.year,
                month: row.month,
                count: row.count,
                display: `${row.year}年${row.month}月`
            })),
            summary: {}
        };

        // 处理状态统计
        statusResult.forEach(row => {
            stats.by_status[row.status] = row.count;
        });

        // 计算摘要
        const currentDate = new Date();
        const currentYear = currentDate.getFullYear();
        const currentMonth = currentDate.getMonth() + 1;

        const [currentMonthResult] = await pool.execute(
            `SELECT COUNT(*) as count
             FROM adoption_feedbacks af
             INNER JOIN adoption_applications aa ON af.adoption_id = aa.id
             WHERE aa.user_id = ? AND af.year = ? AND af.month = ?`,
            [userId, currentYear, currentMonth]
        );

        stats.summary = {
            current_month_feedbacks: currentMonthResult[0]?.count || 0,
            pending_to_submit: Math.max(0, (stats.total_adoptions || 0) - (stats.total_feedbacks || 0))
        };

        res.json({
            code: 200,
            message: 'success',
            data: stats
        });

    } catch (error) {
        console.error('获取用户反馈统计错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取统计失败',
            error: error.message
        });
    }
});
// ==================== 领养申请列表接口（修复筛选） ====================

// 获取领养申请列表（智能权限判断）
// 获取领养申请列表（带权限控制）
app.get('/api/miniapp/adoption-applications', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const { page = 1, page_size = 10, status, show_all } = req.query;
        const offset = (page - 1) * page_size;

        console.log('========== 获取领养申请列表 ==========');
        console.log('用户ID:', userId, '显示全部:', show_all, '状态:', status);

        const pool = require('./config/database');

        // 获取用户角色
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            return res.status(401).json({
                code: 401,
                message: '用户不存在'
            });
        }

        const userRole = users[0].role;
        const isLeader = userRole === 'team_leader' || userRole === 'admin' || userRole === 'super_admin';

        console.log('用户角色:', userRole, '是否是队长:', isLeader);

        // 构建查询语句
        let query = `SELECT 
            aa.id,
            aa.user_id,
            aa.cat_id,
            aa.application_text,
            aa.living_conditions,
            aa.experience,
            aa.proof_photos,
            aa.status,
            aa.created_at,
            aa.updated_at,
            aa.reviewed_by,
            aa.review_date,
            aa.review_feedback,
            c.name as cat_name,
            c.avatar_url as cat_avatar,
            c.color as cat_color,
            u.real_name as user_name,
            u.phone as user_phone,
            u.avatar_url as user_avatar
        FROM adoption_applications aa
        LEFT JOIN cats c ON aa.cat_id = c.id
        LEFT JOIN users u ON aa.user_id = u.id
        WHERE 1=1`;

        const params = [];

        // 🔥 关键修复：更清晰的权限逻辑
        const shouldShowAll = (show_all === 'true' || show_all === '1') && isLeader;

        if (shouldShowAll) {
            // 队长查看所有人（审核页面）
            console.log('队长查看所有人的申请');
        } else {
            // 普通用户或队长在"我的领养"页面：只看自己的申请
            query += ' AND aa.user_id = ?';
            params.push(userId);
            console.log('查看自己的申请，用户ID:', userId);
        }

        // 状态筛选
        if (status && status !== 'all' && status !== '') {
            query += ' AND aa.status = ?';
            params.push(status);
            console.log('状态筛选:', status);
        }

        console.log('查询SQL:', query);
        console.log('查询参数:', params);

        // 获取总数
        const countQuery = `SELECT COUNT(*) as total FROM (${query.replace('SELECT aa.id, aa.user_id, aa.cat_id, aa.application_text, aa.living_conditions, aa.experience, aa.proof_photos, aa.status, aa.created_at, aa.updated_at, aa.reviewed_by, aa.review_date, aa.review_feedback, c.name as cat_name, c.avatar_url as cat_avatar, c.color as cat_color, u.real_name as user_name, u.phone as user_phone, u.avatar_url as user_avatar', 'SELECT 1')}) as count_table`;

        const [countResult] = await pool.execute(countQuery, params);
        const total = countResult[0]?.total || 0;

        // 分页查询
        query += ' ORDER BY aa.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(page_size), offset);

        console.log('执行查询，参数:', params);

        const [applications] = await pool.execute(query, params);

        console.log(`获取到 ${applications.length} 条申请，总计 ${total} 条`);

        // 调试：打印每条申请的用户ID
        applications.forEach((app, index) => {
            console.log(`申请 ${index + 1}: ID=${app.id}, 用户ID=${app.user_id}, 状态=${app.status}, 猫咪=${app.cat_name}`);
        });

        // 解析证明材料照片
        applications.forEach(app => {
            if (app.proof_photos && typeof app.proof_photos === 'string') {
                try {
                    app.proof_photos = JSON.parse(app.proof_photos);
                } catch (e) {
                    console.error('解析证明材料失败:', e);
                    app.proof_photos = [];
                }
            } else {
                app.proof_photos = app.proof_photos || [];
            }
        });

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: applications,
                total: total,
                page: parseInt(page),
                page_size: parseInt(page_size),
                user_role: userRole,
                is_leader: isLeader,
                show_all: shouldShowAll,
                debug: {
                    user_id: userId,
                    received_show_all: show_all,
                    should_show_all: shouldShowAll,
                    sql: query,
                    params: params
                }
            }
        });
    } catch (error) {
        console.error('获取领养申请列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取领养申请列表失败',
            error: error.message
        });
    }
});
// 详细的反馈状态计算函数
function calculateFeedbackStatusDetailed(approvedAt, feedbacks = []) {
    try {
        if (!approvedAt) {
            return {
                status: 'on_time',
                text: '按时提交',
                monthsAdopted: 1,
                monthsLate: 0
            };
        }

        const now = new Date();
        const adoptionDate = new Date(approvedAt);

        if (isNaN(adoptionDate.getTime())) {
            return {
                status: 'on_time',
                text: '按时提交',
                monthsAdopted: 1,
                monthsLate: 0
            };
        }

        console.log(`领养日期: ${adoptionDate.toISOString()}`);
        console.log(`当前日期: ${now.toISOString()}`);

        // 计算领养月数
        const yearsDiff = now.getFullYear() - adoptionDate.getFullYear();
        const monthsDiff = now.getMonth() - adoptionDate.getMonth();
        const monthsAdopted = Math.max(1, yearsDiff * 12 + monthsDiff + 1);
        console.log(`领养月数: ${monthsAdopted}`);

        // 按月份分组反馈
        const feedbackByMonth = {};
        feedbacks.forEach(feedback => {
            if (feedback.year && feedback.month) {
                const key = `${feedback.year}-${String(feedback.month).padStart(2, '0')}`;
                feedbackByMonth[key] = feedback;
                console.log(`反馈月份: ${key}, 提交时间: ${feedback.submitted_at}`);
            }
        });

        // 检查每个月的反馈情况
        let monthsLate = 0;
        let hasPending = false;
        let missingMonths = [];

        // 从领养月份开始，检查每个月的反馈
        for (let i = 1; i <= monthsAdopted; i++) {
            const targetDate = new Date(adoptionDate);
            targetDate.setMonth(adoptionDate.getMonth() + i - 1);

            const year = targetDate.getFullYear();
            const month = targetDate.getMonth() + 1;
            const key = `${year}-${String(month).padStart(2, '0')}`;

            console.log(`检查月份 ${i}: ${key}`);

            if (!feedbackByMonth[key]) {
                // 本月是否已过？
                const targetMonthEnd = new Date(year, month, 0);
                console.log(`本月结束时间: ${targetMonthEnd.toISOString()}`);

                if (now > targetMonthEnd) {
                    monthsLate++;
                    missingMonths.push(key);
                    console.log(`月份 ${key} 已过期，未提交反馈`);
                } else if (year === now.getFullYear() && month === now.getMonth() + 1) {
                    hasPending = true;
                    console.log(`月份 ${key} 是当前月，待提交`);
                }
            } else {
                console.log(`月份 ${key} 已提交反馈`);
            }
        }

        console.log(`总计: 逾期 ${monthsLate} 个月, 待提交: ${hasPending}, 缺失月份: ${missingMonths.join(', ')}`);

        // 确定状态
        if (monthsLate > 0) {
            return {
                status: 'late',
                text: `逾期${monthsLate}个月`,
                monthsAdopted: monthsAdopted,
                monthsLate: monthsLate
            };
        } else if (hasPending) {
            const targetMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            const daysRemaining = targetMonthEnd.getDate() - now.getDate();
            return {
                status: 'pending',
                text: '本月待提交',
                monthsAdopted: monthsAdopted,
                daysRemaining: Math.max(0, daysRemaining)
            };
        } else {
            return {
                status: 'on_time',
                text: '按时提交',
                monthsAdopted: monthsAdopted
            };
        }
    } catch (error) {
        console.error('计算反馈状态失败:', error);
        return {
            status: 'on_time',
            text: '按时提交',
            monthsAdopted: 1,
            monthsLate: 0
        };
    }
}

// 检查筛选条件
function checkFilter(feedbackStatus, late_feedback, pending_feedback) {
    // 如果没有筛选条件，返回所有
    if (!late_feedback && !pending_feedback) {
        return true;
    }

    // 检查逾期筛选
    if (late_feedback === 'true') {
        return feedbackStatus.status === 'late';
    }

    // 检查待交筛选
    if (pending_feedback === 'true') {
        return feedbackStatus.status === 'pending';
    }

    return true;
}
// ==================== 领养反馈接口====================

// 获取领养反馈列表 - 适配现有表结构
app.get('/api/miniapp/adoption-feedbacks', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const { adoption_id, page = 1, page_size = 10, role } = req.query;
        const offset = (page - 1) * page_size;

        console.log('========== 获取领养反馈列表 ==========');
        console.log('用户ID:', userId, '领养ID:', adoption_id, '角色参数:', role);

        const pool = require('./config/database');

        // 获取用户角色
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '用户不存在'
            });
        }

        const userRole = users[0].role;
        console.log('用户角色:', userRole);

        let query = `SELECT 
            af.*,
            aa.cat_id,
            aa.user_id as application_user_id,
            ua.real_name as user_name,
            c.name as cat_name,
            c.avatar_url as cat_avatar
        FROM adoption_feedbacks af
        LEFT JOIN adoption_applications aa ON af.adoption_id = aa.id
        LEFT JOIN cats c ON aa.cat_id = c.id
        LEFT JOIN users ua ON aa.user_id = ua.id
        WHERE 1=1`;

        const params = [];

        // 添加领养ID筛选
        if (adoption_id && adoption_id !== 'undefined') {
            query += ' AND af.adoption_id = ?';
            params.push(adoption_id);
        }

        // 权限处理逻辑
        if (role === 'leader' || userRole === 'team_leader' || userRole === 'admin') {
            // 队长/管理员可以查看所有反馈
            console.log('队长/管理员模式，查看所有反馈');
        } else {
            // 普通用户只能查看自己领养的反馈
            query += ' AND aa.user_id = ?';
            params.push(userId);
            console.log('普通用户模式，只能查看自己领养的反馈');
        }

        // 总数查询
        const countQuery = query.replace(/SELECT.*FROM/, 'SELECT COUNT(*) as total FROM');
        const [countResult] = await pool.execute(countQuery, params);
        const total = countResult[0]?.total || 0;

        // 分页查询
        query += ' ORDER BY af.submitted_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(page_size), offset);

        const [feedbacks] = await pool.execute(query, params);

        console.log(`查询到 ${feedbacks.length} 条反馈`);

        // 解析照片JSON字符串
        feedbacks.forEach(fb => {
            if (fb.photos && typeof fb.photos === 'string') {
                try {
                    fb.photos = JSON.parse(fb.photos);
                } catch (e) {
                    console.error('解析反馈照片失败:', e);
                    fb.photos = [];
                }
            } else if (!fb.photos) {
                fb.photos = [];
            }
        });

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: feedbacks,
                total: total,
                page: parseInt(page),
                page_size: parseInt(page_size)
            }
        });

    } catch (error) {
        console.error('获取领养反馈列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取领养反馈列表失败',
            error: error.message
        });
    }
});
// 获取单个反馈详情
app.get('/api/miniapp/adoption-feedbacks/:id', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const feedbackId = req.params.id;

        console.log('========== 获取反馈详情 ==========');
        console.log('用户ID:', userId, '反馈ID:', feedbackId);

        const pool = require('./config/database');

        // 获取反馈信息
        const [feedbacks] = await pool.execute(
            `SELECT af.*, aa.cat_id, aa.user_id as adopter_id, c.name as cat_name
            FROM adoption_feedbacks af
            LEFT JOIN adoption_applications aa ON af.adoption_id = aa.id
            LEFT JOIN cats c ON aa.cat_id = c.id
            WHERE af.id = ?`,
            [feedbackId]
        );

        if (feedbacks.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '反馈不存在'
            });
        }

        const feedback = feedbacks[0];

        // 检查权限
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        const userRole = users[0]?.role;
        const isAdopter = feedback.adopter_id === userId;
        const isLeader = userRole === 'team_leader' || userRole === 'admin';

        if (!isAdopter && !isLeader) {
            return res.status(403).json({
                code: 403,
                message: '没有权限查看该反馈'
            });
        }

        // 解析照片JSON
        if (feedback.photos) {
            try {
                feedback.photos = JSON.parse(feedback.photos);
            } catch (e) {
                console.error('解析反馈照片失败:', e);
                feedback.photos = [];
            }
        }

        res.json({
            code: 200,
            message: 'success',
            data: feedback
        });

    } catch (error) {
        console.error('获取反馈详情错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取反馈详情失败'
        });
    }
});




// 获取用户自己的领养申请（用于反馈记录）
app.get('/api/miniapp/my-adoptions', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const { page = 1, page_size = 10 } = req.query;
        const offset = (page - 1) * page_size;

        const pool = require('./config/database');

        // 只获取当前用户的已批准领养申请
        const [applications] = await pool.execute(
            `SELECT 
        aa.id,
        aa.cat_id,
        aa.status,
        aa.review_date as approved_at,
        aa.created_at,
        c.name as cat_name,
        c.avatar_url as cat_avatar,
        c.color as cat_color
      FROM adoption_applications aa
      LEFT JOIN cats c ON aa.cat_id = c.id
      WHERE aa.user_id = ? AND aa.status = 'approved'
      ORDER BY aa.review_date DESC
      LIMIT ? OFFSET ?`,
            [userId, parseInt(page_size), offset]
        );

        // 获取每个申请的反馈数量
        for (const app of applications) {
            const [feedbacks] = await pool.execute(
                'SELECT COUNT(*) as count FROM adoption_feedbacks WHERE adoption_id = ?',
                [app.id]
            );
            app.feedbacks_count = feedbacks[0].count || 0;
        }

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: applications,
                page: parseInt(page),
                page_size: parseInt(page_size)
            }
        });

    } catch (error) {
        console.error('获取我的领养记录错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取失败'
        });
    }
});


// 后端示例：状态同步脚本
app.post('/api/admin/sync-cat-status', async (req, res) => {
    try {
        // 1. 获取所有标记为"已领养"的猫咪
        const adoptedCats = await Cat.findAll({
            where: { adoption_status: 'not_available' }
        });

        const fixedCats = [];

        // 2. 检查每只猫咪是否有活跃的领养申请
        for (const cat of adoptedCats) {
            const activeAdoption = await AdoptionApplication.findOne({
                where: {
                    cat_id: cat.id,
                    status: ['approved', 'reviewing']
                }
            });

            // 3. 如果没有活跃申请，更新状态为"可领养"
            if (!activeAdoption) {
                await cat.update({ adoption_status: 'available' });
                fixedCats.push(cat.id);
            }
        }

        res.json({
            code: 200,
            message: '状态同步完成',
            data: {
                total_checked: adoptedCats.length,
                fixed_count: fixedCats.length,
                fixed_ids: fixedCats
            }
        });

    } catch (error) {
        res.status(500).json({
            code: 500,
            message: '同步失败: ' + error.message
        });
    }
});

// 队长查看所有反馈记录
app.get('/api/miniapp/all-feedbacks', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const { page = 1, page_size = 10, search, status, date } = req.query;
        const offset = (page - 1) * page_size;

        // 检查权限
        const pool = require('./config/database');
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0 || (users[0].role !== 'team_leader' && users[0].role !== 'admin')) {
            return res.status(403).json({
                code: 403,
                message: '需要队长或管理员权限'
            });
        }

        // 构建查询
        let query = `SELECT 
      af.*,
      aa.cat_id,
      aa.user_id as adopter_id,
      c.name as cat_name,
      u.real_name as user_name,
      u.phone as user_phone
    FROM adoption_feedbacks af
    LEFT JOIN adoption_applications aa ON af.adoption_id = aa.id
    LEFT JOIN cats c ON aa.cat_id = c.id
    LEFT JOIN users u ON aa.user_id = u.id
    WHERE 1=1`;

        const params = [];

        if (search) {
            query += ' AND (c.name LIKE ? OR u.real_name LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }

        if (status && status !== 'all') {
            query += ' AND af.status = ?';
            params.push(status);
        }

        if (date) {
            query += ' AND DATE(af.submitted_at) = ?';
            params.push(date);
        }

        query += ' ORDER BY af.submitted_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(page_size), offset);

        const [feedbacks] = await pool.execute(query, params);

        // 解析照片
        feedbacks.forEach(fb => {
            if (fb.photos) {
                try {
                    fb.photos = JSON.parse(fb.photos);
                } catch (e) {
                    fb.photos = [];
                }
            }
        });

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: feedbacks,
                page: parseInt(page),
                page_size: parseInt(page_size)
            }
        });

    } catch (error) {
        console.error('获取所有反馈错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取失败'
        });
    }
});

app.post('/api/miniapp/adoption-feedbacks/:id/review', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const feedbackId = req.params.id;
        const { review_comment, status = 'reviewed' } = req.body;

        console.log('========== 审核反馈 ==========');
        console.log('审核人ID:', userId, '反馈ID:', feedbackId);

        const pool = require('./config/database');

        // 检查权限
        const [users] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0 || (users[0].role !== 'team_leader' && users[0].role !== 'admin')) {
            return res.status(403).json({
                code: 403,
                message: '需要队长或管理员权限'
            });
        }

        // 更新反馈状态
        const [result] = await pool.execute(
            `UPDATE adoption_feedbacks 
             SET status = ?, reviewed_by = ?, review_comment = ?, submitted_at = NOW()
             WHERE id = ?`,
            [status, userId, review_comment, feedbackId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                code: 404,
                message: '反馈不存在'
            });
        }

        res.json({
            code: 200,
            message: '审核成功',
            data: {
                feedback_id: feedbackId,
                reviewed_by: userId,
                review_comment: review_comment,
                status: status
            }
        });

    } catch (error) {
        console.error('审核反馈错误:', error);
        res.status(500).json({
            code: 500,
            message: '审核失败'
        });
    }
});
// ==================== 小程序用户统计接口 ====================

// 测试接口（不认证）
app.get('/api/miniapp/users/stats/test', (req, res) => {
    console.log('🎯 /api/miniapp/users/stats/test 被调用');
    res.json({
        code: 200,
        message: '测试成功',
        data: {
            favoritesCount: 8,
            postsCount: 4,
            rescueApplications: 2,
            adoptionApplications: 1
        }
    });
});

// 正式接口（需要认证）
app.get('/api/miniapp/users/stats', authenticateToken, async (req, res) => {
    try {
        console.log('🎯 ========== /api/miniapp/users/stats 被调用 ==========');
        console.log('🔐 用户ID:', req.userId);
        console.log('📋 请求头:', req.headers);

        if (!req.userId) {
            console.log('❌ 用户ID不存在，认证可能失败');
            return res.status(401).json({
                code: 401,
                message: '未认证'
            });
        }

        const userId = req.userId;
        const pool = require('./config/database');

        console.log('📊 开始查询数据库...');

        // 如果数据库表不存在，先返回模拟数据
        try {
            // 获取收藏数量
            const [favoritesResult] = await pool.execute(
                'SELECT COUNT(*) as count FROM favorites WHERE user_id = ?',
                [userId]
            );

            // 获取动态数量
            const [postsResult] = await pool.execute(
                'SELECT COUNT(*) as count FROM posts WHERE user_id = ? AND status = ?',
                [userId, 'published']
            );

            // 获取救助申请数量
            const [rescueResult] = await pool.execute(
                'SELECT COUNT(*) as count FROM rescue_applications WHERE user_id = ?',
                [userId]
            );

            // 获取领养申请数量
            const [adoptionResult] = await pool.execute(
                'SELECT COUNT(*) as count FROM adoption_applications WHERE user_id = ?',
                [userId]
            );

            const response = {
                code: 200,
                message: 'success',
                data: {
                    favoritesCount: favoritesResult[0]?.count || 0,
                    postsCount: postsResult[0]?.count || 0,
                    rescueApplications: rescueResult[0]?.count || 0,
                    adoptionApplications: adoptionResult[0]?.count || 0
                }
            };

            console.log('✅ 返回真实数据:', response);
            res.json(response);

        } catch (dbError) {
            console.error('❌ 数据库查询失败:', dbError);
            // 数据库错误时返回模拟数据
            const mockResponse = {
                code: 200,
                message: 'success',
                data: {
                    favoritesCount: 5,
                    postsCount: 3,
                    rescueApplications: 2,
                    adoptionApplications: 1
                },
                debug: '使用模拟数据'
            };
            console.log('🎨 返回模拟数据:', mockResponse);
            res.json(mockResponse);
        }

    } catch (error) {
        console.error('❌ 接口异常:', error);
        res.status(500).json({
            code: 500,
            message: '服务器错误',
            error: error.message
        });
    }
});

// 18. 获取首页通知接口
// 修改现有的通知获取接口，支持新字段
app.get('/api/miniapp/notifications/user', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const { page = 1, page_size = 10, limit } = req.query;
        const queryLimit = limit || page_size;
        const offset = (page - 1) * queryLimit;

        console.log('========== 获取用户通知 ==========');
        console.log('用户ID:', userId, '页码:', page, '每页:', queryLimit);

        const pool = require('./config/database');

        // 获取用户通知
        const [notifications] = await pool.execute(
            `SELECT 
                n.*, 
                un.is_read, 
                un.read_at,
                u.real_name as creator_name
            FROM notifications n
            LEFT JOIN user_notifications un ON n.id = un.notification_id AND un.user_id = ?
            LEFT JOIN users u ON n.created_by = u.id
            WHERE n.is_active = TRUE
            AND (n.target_role = 'all' 
                 OR (n.target_role = 'student' AND (SELECT role FROM users WHERE id = ?) = 'student')
                 OR (n.target_role = 'team_member' AND (SELECT role FROM users WHERE id = ?) IN ('team_member', 'team_leader', 'admin', 'super_admin'))
                 OR (n.target_role = 'team_leader' AND (SELECT role FROM users WHERE id = ?) IN ('team_leader', 'admin', 'super_admin'))
                 OR (n.target_role = 'admin' AND (SELECT role FROM users WHERE id = ?) IN ('admin', 'super_admin'))
                 OR (n.target_role = 'specific' AND un.user_id = ?))
            ORDER BY n.is_urgent DESC, n.created_at DESC
            LIMIT ? OFFSET ?`,
            [userId, userId, userId, userId, userId, userId, queryLimit, offset]
        );

        console.log(`获取到 ${notifications.length} 条通知`);

        // 解析 related_data 字段
        notifications.forEach(notification => {
            if (notification.related_data) {
                try {
                    notification.related_data = JSON.parse(notification.related_data);
                } catch (e) {
                    console.error('解析 related_data 失败:', e);
                    notification.related_data = {};
                }
            } else {
                notification.related_data = {};
            }

            // 格式化时间
            if (notification.created_at) {
                notification.created_at_text = formatTimeAgo(notification.created_at);
            }
        });

        // 获取总数
        const [countResult] = await pool.execute(
            `SELECT COUNT(*) as total
            FROM notifications n
            LEFT JOIN user_notifications un ON n.id = un.notification_id AND un.user_id = ?
            WHERE n.is_active = TRUE
            AND (n.target_role = 'all' 
                 OR (n.target_role = 'student' AND (SELECT role FROM users WHERE id = ?) = 'student')
                 OR (n.target_role = 'team_member' AND (SELECT role FROM users WHERE id = ?) IN ('team_member', 'team_leader', 'admin', 'super_admin'))
                 OR (n.target_role = 'team_leader' AND (SELECT role FROM users WHERE id = ?) IN ('team_leader', 'admin', 'super_admin'))
                 OR (n.target_role = 'admin' AND (SELECT role FROM users WHERE id = ?) IN ('admin', 'super_admin'))
                 OR (n.target_role = 'specific' AND un.user_id = ?))`,
            [userId, userId, userId, userId, userId, userId]
        );

        const total = countResult[0]?.total || 0;
        const unreadCount = await getUnreadCount(userId);

        res.json({
            code: 200,
            message: 'success',
            data: {
                notifications: notifications,
                total: total,
                unread_count: unreadCount,
                page: parseInt(page),
                page_size: parseInt(queryLimit)
            }
        });

    } catch (error) {
        console.error('获取用户通知错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取通知失败'
        });
    }
});

// 获取未读数量
async function getUnreadCount(userId) {
    const pool = require('./config/database');
    const [result] = await pool.execute(
        `SELECT COUNT(*) as count
        FROM user_notifications un
        JOIN notifications n ON un.notification_id = n.id
        WHERE un.user_id = ? AND un.is_read = FALSE AND n.is_active = TRUE`,
        [userId]
    );
    return result[0]?.count || 0;
}

// 时间格式化函数
function formatTimeAgo(dateTime) {
    const date = new Date(dateTime);
    const now = new Date();
    const diff = now - date;

    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;

    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hour = date.getHours().toString().padStart(2, '0');
    const minute = date.getMinutes().toString().padStart(2, '0');

    return `${year}年${month}月${day}日 ${hour}:${minute}`;
}

// backend/app.js 或你的主路由文件

// ==================== 动态相关接口 ====================

// ========== 点赞相关API ==========

// 点赞/取消点赞动态 - 使用 /like-action 路径
// 点赞/取消点赞动态 - 使用 /like-action 路径
app.post('/api/miniapp/posts/:id/like-action', authenticateToken, async (req, res) => {
    console.log('🎯 /api/miniapp/posts/:id/like-action 被调用！');
    console.log('请求参数ID:', req.params.id, '用户ID:', req.userId);

    try {
        const userId = req.userId;
        const postId = req.params.id;

        const pool = require('./config/database');

        // 🔥 修改：允许 approved 和 published 状态的动态
        const [posts] = await pool.execute(
            'SELECT id FROM posts WHERE id = ? AND (status = "published" OR status = "approved")',
            [postId]
        );

        if (posts.length === 0) {
            console.log('动态不存在或状态不符合要求');
            return res.status(404).json({
                code: 404,
                message: '动态不存在'
            });
        }

        // 检查是否已经点赞
        const [existingLikes] = await pool.execute(
            'SELECT id FROM post_likes WHERE user_id = ? AND post_id = ?',
            [userId, postId]
        );

        let action = '';
        if (existingLikes.length > 0) {
            console.log('取消点赞');
            // 取消点赞
            await pool.execute(
                'DELETE FROM post_likes WHERE user_id = ? AND post_id = ?',
                [userId, postId]
            );
            action = 'unlike';
        } else {
            console.log('点赞');
            // 添加点赞
            await pool.execute(
                'INSERT INTO post_likes (user_id, post_id, created_at) VALUES (?, ?, NOW())',
                [userId, postId]
            );
            action = 'like';
        }

        // 获取最新的点赞数量
        const [likeCountResult] = await pool.execute(
            'SELECT COUNT(*) as count FROM post_likes WHERE post_id = ?',
            [postId]
        );

        const likeCount = likeCountResult[0].count;

        console.log('操作完成:', action, '当前点赞数:', likeCount);

        res.json({
            code: 200,
            message: '操作成功',
            data: {
                like_count: likeCount,
                liked: action === 'like'
            }
        });
    } catch (error) {
        console.error('点赞操作错误:', error);
        res.status(500).json({
            code: 500,
            message: '操作失败'
        });
    }
});

// 点赞动态 - 使用 /like 路径（兼容性）
app.post('/api/miniapp/posts/:id/like', authenticateToken, async (req, res) => {
    console.log('🎯 /api/miniapp/posts/:id/like 被调用！');
    // 直接调用上面的逻辑
    return await app._router.stack.find(layer =>
        layer.route && layer.route.path === '/api/miniapp/posts/:id/like-action'
    ).handle(req, res);
});
// 19. 获取首页动态接口
// 19. 获取首页动态接口（修改版）
// 动态列表/首页接口
app.get('/api/miniapp/posts/home', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const pageSize = parseInt(req.query.pageSize) || 10;
        const offset = (page - 1) * pageSize;

        console.log('获取动态列表，参数:', { page, pageSize });

        const pool = require('./config/database');

        const [posts] = await pool.execute(
            `SELECT p.*, 
                    u.real_name as user_name,
                    u.avatar_url as user_avatar,
                    c.name as cat_name
             FROM posts p
             LEFT JOIN users u ON p.user_id = u.id
             LEFT JOIN cats c ON p.cat_id = c.id
             WHERE p.status = 'published'
             ORDER BY p.created_at DESC
             LIMIT ? OFFSET ?`,
            [pageSize, offset]
        );

        // 🔥 关键：处理每一条动态的照片数据
        const processedPosts = posts.map(post => {
            // 处理照片
            let photos = [];
            if (post.photos) {
                try {
                    if (typeof post.photos === 'string') {
                        const parsed = JSON.parse(post.photos);
                        photos = Array.isArray(parsed) ? parsed : [parsed];
                    } else if (Array.isArray(post.photos)) {
                        photos = post.photos;
                    }
                } catch (e) {
                    console.error('解析动态照片失败:', e);
                    photos = [];
                }
            }

            // 处理用户头像
            let userAvatar = post.user_avatar || '';
            if (userAvatar && typeof userAvatar === 'string') {
                try {
                    const parsedAvatar = JSON.parse(userAvatar);
                    if (Array.isArray(parsedAvatar) && parsedAvatar.length > 0) {
                        userAvatar = parsedAvatar[0];
                    }
                } catch (e) {
                    // 如果不是JSON，直接使用
                }
            }

            return {
                ...post,
                photos: photos,  // 确保是数组
                user_avatar: userAvatar,
                // 添加格式化时间
                created_at: formatDate(post.created_at)
            };
        });

        // 获取总数
        const [countResult] = await pool.execute(
            'SELECT COUNT(*) as total FROM posts WHERE status = "published"'
        );

        res.json({
            code: 200,
            message: 'success',
            data: {
                posts: processedPosts,
                pagination: {
                    page: page,
                    pageSize: pageSize,
                    total: countResult[0].total,
                    hasMore: processedPosts.length >= pageSize
                }
            }
        });

    } catch (error) {
        console.error('获取动态列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取动态列表失败'
        });
    }
});
// 创建动态接口（需要修改）
app.post('/api/miniapp/posts', authenticateToken, async (req, res) => {
    try {
        const { title, content, photos, location, cat_id } = req.body;
        const userId = req.userId;

        console.log('========== 创建动态 ==========');
        console.log('用户ID:', userId, '标题:', title);

        if (!title || !content) {
            return res.status(400).json({
                code: 400,
                message: '标题和内容不能为空'
            });
        }

        const pool = require('./config/database');

        // 插入动态，状态默认为 'pending'（待审核）
        const [result] = await pool.execute(
            `INSERT INTO posts (user_id, title, content, photos, location, cat_id, status) 
             VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
            [userId, title, content, photos || '[]', location || null, cat_id || null]
        );

        console.log('创建动态成功，ID:', result.insertId);

        res.json({
            code: 200,
            message: '动态提交成功，等待管理员审核',
            data: {
                id: result.insertId,
                status: 'pending'
            }
        });

    } catch (error) {
        console.error('创建动态错误:', error);
        res.status(500).json({
            code: 500,
            message: '创建动态失败'
        });
    }
});

// 格式化相对时间的辅助函数
function formatRelativeTime(timestamp) {
    if (!timestamp) return '';

    const date = new Date(timestamp);
    if (isNaN(date.getTime())) return '';

    const now = new Date();
    const diff = Math.floor((now - date) / 1000); // 秒数差

    if (diff < 60) return '刚刚';
    if (diff < 3600) return Math.floor(diff / 60) + '分钟前';
    if (diff < 86400) return Math.floor(diff / 3600) + '小时前';
    if (diff < 2592000) return Math.floor(diff / 86400) + '天前';

    // 超过一个月显示具体日期
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}
// ========== 点赞相关接口 ==========


// 20. 获取动态详情 - 更新版包含点赞信息
// 动态详情接口 - 确保返回正确的JSON格式
app.get('/api/miniapp/posts/:id', async (req, res) => {
    try {
        const postId = req.params.id;
        console.log('获取动态详情，ID:', postId);

        const pool = require('./config/database');

        const [posts] = await pool.execute(
            `SELECT p.*, 
                    u.real_name as user_name,
                    u.avatar_url as user_avatar,
                    c.name as cat_name
             FROM posts p
             LEFT JOIN users u ON p.user_id = u.id
             LEFT JOIN cats c ON p.cat_id = c.id
             WHERE p.id = ? AND p.status = 'published'`,
            [postId]
        );

        if (posts.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '动态不存在'
            });
        }

        const post = posts[0];

        // 🔥 关键：正确处理照片数据
        let photos = [];
        if (post.photos) {
            try {
                if (typeof post.photos === 'string') {
                    const parsed = JSON.parse(post.photos);
                    photos = Array.isArray(parsed) ? parsed : [parsed];
                } else if (Array.isArray(post.photos)) {
                    photos = post.photos;
                }
            } catch (e) {
                console.error('解析动态照片失败:', e);
                photos = [];
            }
        }

        // 处理用户头像
        let userAvatar = post.user_avatar || '';
        if (userAvatar && typeof userAvatar === 'string') {
            try {
                const parsedAvatar = JSON.parse(userAvatar);
                if (Array.isArray(parsedAvatar) && parsedAvatar.length > 0) {
                    userAvatar = parsedAvatar[0];
                }
            } catch (e) {
                // 如果不是JSON，直接使用
            }
        }

        // 返回处理后的数据
        const responseData = {
            ...post,
            photos: photos,  // 确保是数组，不是字符串
            user_avatar: userAvatar
        };

        console.log('返回的动态详情数据:', {
            id: responseData.id,
            photos_count: responseData.photos.length,
            photos: responseData.photos,
            user_avatar: responseData.user_avatar
        });

        res.json({
            code: 200,
            message: 'success',
            data: responseData
        });

    } catch (error) {
        console.error('获取动态详情错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取动态详情失败'
        });
    }
});

// 添加测试路由（临时使用）
app.post('/api/miniapp/test-like', authenticateToken, (req, res) => {
    console.log('✅ 测试点赞接口被调用');
    res.json({
        code: 200,
        message: '测试成功',
        data: {
            like_count: 100,
            liked: true,
            test: true
        }
    });
});



// 21. 创建动态
app.post('/api/miniapp/posts', authenticateToken, async (req, res) => {
    try {
        console.log('========== 创建动态 ==========');
        console.log('用户ID:', req.userId);
        console.log('请求数据:', req.body);

        const pool = require('./config/database');

        const {
            title, content, photos, cat_id, location
        } = req.body;

        if (!content) {
            return res.status(400).json({
                code: 400,
                message: '动态内容不能为空'
            });
        }

        const [result] = await pool.execute(
            `INSERT INTO posts (
        user_id, title, content, photos, cat_id, location,
        status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'published', NOW(), NOW())`,
            [
                req.userId,
                title || null,
                content,
                photos || '[]',
                cat_id || null,
                location || null
            ]
        );

        console.log('动态创建成功，ID:', result.insertId);

        res.setHeader('Content-Type', 'application/json');
        res.status(201).json({
            code: 200,
            message: '发布动态成功',
            data: {
                id: result.insertId
            }
        });
    } catch (error) {
        console.error('发布动态错误:', error);
        res.status(500).json({
            code: 500,
            message: '发布动态失败'
        });
    }
});


// 23. 删除用户动态
app.delete('/api/miniapp/posts/:id', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const postId = req.params.id;
        console.log('========== 删除动态 ==========');
        console.log('用户ID:', userId, '动态ID:', postId);

        const pool = require('./config/database');

        // 检查动态是否存在且属于当前用户
        const [posts] = await pool.execute(
            'SELECT id FROM posts WHERE id = ? AND user_id = ?',
            [postId, userId]
        );

        if (posts.length === 0) {
            console.log('动态不存在或无权删除');
            return res.status(404).json({
                code: 404,
                message: '动态不存在或无权删除'
            });
        }

        // 软删除：更新状态为deleted
        await pool.execute(
            "UPDATE posts SET status = 'deleted', updated_at = NOW() WHERE id = ?",
            [postId]
        );

        console.log('动态删除成功');

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: '删除动态成功'
        });
    } catch (error) {
        console.error('删除动态错误:', error);
        res.status(500).json({
            code: 500,
            message: '删除动态失败'
        });
    }
});
// 在后端添加这个接口（在 app.js 或你的路由文件中）
// 在后端添加完整的猫咪列表接口

// 1. 获取公开猫咪列表（无需登录）
app.get('/api/miniapp/cats/public', async (req, res) => {
    try {
        console.log('========== 获取公开猫咪列表 ==========');

        const pool = require('./config/database');

        // 构建查询
        let query = `
            SELECT 
                id, name, avatar_url, photos,
                gender, age, color, health_status,
                personality, sterilization_status, vaccination_status,
                location, current_status, description,
                adoption_status, rescue_status, is_active,
                created_at
            FROM cats 
            WHERE is_active = 1 
            AND current_status != 'passed_away'
        `;

        const params = [];

        console.log('执行查询:', query);

        const [cats] = await pool.execute(query, params);

        console.log(`获取到 ${cats.length} 只猫咪`);

        // 处理数据
        const processedCats = cats.map(cat => {
            // 处理照片JSON
            if (cat.photos && typeof cat.photos === 'string') {
                try {
                    cat.photos = JSON.parse(cat.photos);
                } catch (e) {
                    cat.photos = [];
                }
            }

            // 确保有默认头像
            if (!cat.avatar_url) {
                cat.avatar_url = '/images/default-cat.jpg';
            }

            // 转换领养状态显示文本
            cat.adoption_status_text = {
                'available': '可领养',
                'not_available': '不可领养',
                'pending': '审核中'
            }[cat.adoption_status] || cat.adoption_status;

            return cat;
        });

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: processedCats,
                total: processedCats.length
            }
        });

    } catch (error) {
        console.error('获取猫咪列表失败:', error);
        res.status(500).json({
            code: 500,
            message: '获取猫咪列表失败',
            error: error.message
        });
    }
});

// 2. 获取猫咪列表（带分页，可选参数）
app.get('/api/miniapp/cats', authenticateToken, async (req, res) => {
    try {
        console.log('========== 获取猫咪列表 ==========');
        console.log('查询参数:', req.query);

        const pool = require('./config/database');

        const {
            page = 1,
            pageSize = 20,
            search = '',
            adoption_status,
            current_status = 'in_campus',
            is_active = 1
        } = req.query;

        // 计算分页
        const offset = (parseInt(page) - 1) * parseInt(pageSize);
        const limit = parseInt(pageSize);

        // 构建查询
        let query = `
            SELECT 
                id, name, avatar_url, photos,
                gender, age, color, health_status,
                personality, sterilization_status, vaccination_status,
                location, current_status, description,
                adoption_status, rescue_status, is_active,
                created_at
            FROM cats 
            WHERE 1=1
        `;

        const params = [];

        // 是否活跃
        query += ' AND is_active = ?';
        params.push(is_active);

        // 当前状态筛选
        if (current_status) {
            query += ' AND current_status = ?';
            params.push(current_status);
        }

        // 领养状态筛选
        if (adoption_status) {
            query += ' AND adoption_status = ?';
            params.push(adoption_status);
        }

        // 搜索条件
        if (search) {
            query += ' AND (name LIKE ? OR location LIKE ? OR description LIKE ?)';
            const searchPattern = `%${search}%`;
            params.push(searchPattern, searchPattern, searchPattern);
        }

        // 排序
        query += ' ORDER BY created_at DESC';

        // 分页
        query += ' LIMIT ? OFFSET ?';
        params.push(limit, offset);

        console.log('执行查询:', query);
        console.log('参数:', params);

        // 执行查询
        const [cats] = await pool.execute(query, params);

        // 获取总数
        let countQuery = 'SELECT COUNT(*) as total FROM cats WHERE 1=1 AND is_active = ?';
        const countParams = [is_active];

        if (current_status) {
            countQuery += ' AND current_status = ?';
            countParams.push(current_status);
        }

        if (adoption_status) {
            countQuery += ' AND adoption_status = ?';
            countParams.push(adoption_status);
        }

        if (search) {
            countQuery += ' AND (name LIKE ? OR location LIKE ? OR description LIKE ?)';
            const searchPattern = `%${search}%`;
            countParams.push(searchPattern, searchPattern, searchPattern);
        }

        const [countResult] = await pool.execute(countQuery, countParams);
        const total = countResult[0].total;

        console.log(`获取到 ${cats.length} 只猫咪，总数: ${total}`);

        // 处理数据
        const processedCats = cats.map(cat => {
            // 处理照片JSON
            if (cat.photos && typeof cat.photos === 'string') {
                try {
                    cat.photos = JSON.parse(cat.photos);
                } catch (e) {
                    cat.photos = [];
                }
            }

            // 确保有默认头像
            if (!cat.avatar_url) {
                cat.avatar_url = '/images/default-cat.jpg';
            }

            return cat;
        });

        res.json({
            code: 200,
            message: 'success',
            data: {
                list: processedCats,
                total: total,
                page: parseInt(page),
                pageSize: parseInt(pageSize),
                totalPages: Math.ceil(total / parseInt(pageSize))
            }
        });

    } catch (error) {
        console.error('获取猫咪列表失败:', error);
        res.status(500).json({
            code: 500,
            message: '获取猫咪列表失败',
            error: error.message
        });
    }
});
// ==================== 收藏相关接口 ====================

// server.js - 修复收藏API路由

// ========== 收藏相关API ==========

// 获取用户收藏的猫咪列表（带分页）
app.get('/api/miniapp/favorites', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const { page = 1, page_size = 10, keyword } = req.query;
        const offset = (page - 1) * page_size;

        console.log('========== 获取收藏列表 ==========');
        console.log('用户ID:', userId, '页码:', page, '页大小:', page_size, '关键词:', keyword);

        const pool = require('./config/database');

        let whereClause = 'WHERE f.user_id = ? AND c.is_active = TRUE';
        const queryParams = [userId];

        // 添加搜索条件
        if (keyword) {
            whereClause += ' AND (c.name LIKE ? OR c.description LIKE ?)';
            const searchKeyword = `%${keyword}%`;
            queryParams.push(searchKeyword, searchKeyword);
        }

        // 查询收藏数据
        const [favorites] = await pool.execute(
            `SELECT 
                c.*, 
                f.created_at as favorite_time,
                f.id as favorite_id
             FROM favorites f
             LEFT JOIN cats c ON f.cat_id = c.id
             ${whereClause}
             ORDER BY f.created_at DESC
             LIMIT ? OFFSET ?`,
            [...queryParams, parseInt(page_size), offset]
        );

        // 查询总数
        const [countResult] = await pool.execute(
            `SELECT COUNT(*) as total
             FROM favorites f
             LEFT JOIN cats c ON f.cat_id = c.id
             ${whereClause}`,
            queryParams
        );

        const total = countResult[0]?.total || 0;

        console.log(`获取到 ${favorites.length} 条收藏，总计 ${total} 条`);

        // 处理猫咪照片数据
        const processedFavorites = favorites.map(item => {
            // 解析照片数组
            let photos = [];
            if (item.photos && typeof item.photos === 'string') {
                try {
                    photos = JSON.parse(item.photos);
                } catch (e) {
                    console.error('解析照片数据失败:', e);
                }
            }

            return {
                ...item,
                photos: photos
            };
        });

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: 'success',
            data: {
                list: processedFavorites,
                total: total,
                page: parseInt(page),
                page_size: parseInt(page_size)
            }
        });
    } catch (error) {
        console.error('获取收藏列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取收藏列表失败'
        });
    }
});

// 添加收藏
app.post('/api/miniapp/favorites', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const { cat_id } = req.body;

        console.log('========== 添加收藏 ==========');
        console.log('用户ID:', userId, '猫咪ID:', cat_id);

        if (!cat_id) {
            return res.status(400).json({
                code: 400,
                message: '猫咪ID不能为空'
            });
        }

        const pool = require('./config/database');

        // 检查猫咪是否存在
        const [cats] = await pool.execute(
            'SELECT id FROM cats WHERE id = ? AND is_active = TRUE',
            [cat_id]
        );

        if (cats.length === 0) {
            console.log('猫咪不存在');
            return res.status(404).json({
                code: 404,
                message: '猫咪不存在'
            });
        }

        // 检查是否已收藏
        const [existing] = await pool.execute(
            'SELECT id FROM favorites WHERE user_id = ? AND cat_id = ?',
            [userId, cat_id]
        );

        if (existing.length > 0) {
            console.log('已收藏过此猫咪');
            return res.json({
                code: 200,
                message: '已收藏过此猫咪',
                data: { is_favorite: true }
            });
        }

        // 插入收藏记录
        await pool.execute(
            'INSERT INTO favorites (user_id, cat_id, created_at) VALUES (?, ?, NOW())',
            [userId, cat_id]
        );

        console.log('收藏成功');

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: '收藏成功',
            data: { is_favorite: true }
        });
    } catch (error) {
        console.error('添加收藏错误:', error);
        res.status(500).json({
            code: 500,
            message: '收藏失败'
        });
    }
});

// 取消收藏（单个）
app.delete('/api/miniapp/favorites/:catId', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const catId = req.params.catId;
        console.log('========== 取消收藏 ==========');
        console.log('用户ID:', userId, '猫咪ID:', catId);

        const pool = require('./config/database');

        // 检查是否已收藏
        const [existing] = await pool.execute(
            'SELECT id FROM favorites WHERE user_id = ? AND cat_id = ?',
            [userId, catId]
        );

        if (existing.length === 0) {
            console.log('未收藏此猫咪');
            return res.json({
                code: 200,
                message: '未收藏此猫咪',
                data: { is_favorite: false }
            });
        }

        // 删除收藏记录
        await pool.execute(
            'DELETE FROM favorites WHERE user_id = ? AND cat_id = ?',
            [userId, catId]
        );

        console.log('取消收藏成功');

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: '取消收藏成功',
            data: { is_favorite: false }
        });
    } catch (error) {
        console.error('取消收藏错误:', error);
        res.status(500).json({
            code: 500,
            message: '取消收藏失败'
        });
    }
});

// 批量取消收藏
app.post('/api/miniapp/favorites/batch-delete', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const { cat_ids } = req.body;

        console.log('========== 批量取消收藏 ==========');
        console.log('用户ID:', userId, '猫咪ID列表:', cat_ids);

        if (!cat_ids || !Array.isArray(cat_ids) || cat_ids.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '请选择要取消收藏的猫咪'
            });
        }

        const pool = require('./config/database');

        // 创建占位符
        const placeholders = cat_ids.map(() => '?').join(',');

        // 批量删除收藏记录
        const [result] = await pool.execute(
            `DELETE FROM favorites WHERE user_id = ? AND cat_id IN (${placeholders})`,
            [userId, ...cat_ids]
        );

        console.log(`批量取消收藏成功，共取消 ${result.affectedRows} 条`);

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: `已取消 ${result.affectedRows} 个收藏`
        });
    } catch (error) {
        console.error('批量取消收藏错误:', error);
        res.status(500).json({
            code: 500,
            message: '取消收藏失败'
        });
    }
});

// 检查猫咪收藏状态
app.get('/api/miniapp/favorites/check/:catId', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const catId = req.params.catId;
        console.log('========== 检查收藏状态 ==========');
        console.log('用户ID:', userId, '猫咪ID:', catId);

        const pool = require('./config/database');

        const [existing] = await pool.execute(
            'SELECT id FROM favorites WHERE user_id = ? AND cat_id = ?',
            [userId, catId]
        );

        const isFavorite = existing.length > 0;

        console.log('收藏状态:', isFavorite ? '已收藏' : '未收藏');

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: 'success',
            data: { is_favorite: isFavorite }
        });
    } catch (error) {
        console.error('检查收藏状态错误:', error);
        res.status(500).json({
            code: 500,
            message: '检查收藏状态失败'
        });
    }
});

// 获取收藏数量
app.get('/api/miniapp/favorites/count', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        console.log('========== 获取收藏数量 ==========');
        console.log('用户ID:', userId);

        const pool = require('./config/database');

        const [countResult] = await pool.execute(
            'SELECT COUNT(*) as total FROM favorites WHERE user_id = ?',
            [userId]
        );

        const total = countResult[0]?.total || 0;

        console.log('收藏数量:', total);

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: 'success',
            data: { total: total }
        });
    } catch (error) {
        console.error('获取收藏数量错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取收藏数量失败'
        });
    }
});



// ==================== 用户个人中心接口 ====================

// 27. 获取用户个人资料
app.get('/api/miniapp/users/profile', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        console.log('========== 获取用户个人资料 ==========');
        console.log('用户ID:', userId);

        const pool = require('./config/database');

        const [users] = await pool.execute(
            `SELECT id, username, real_name, role, phone, email, avatar_url, 
              department, student_id, status, created_at, updated_at
       FROM users WHERE id = ? AND status = 'active'`,
            [userId]
        );

        if (users.length === 0) {
            console.log('用户不存在');
            return res.status(404).json({
                code: 404,
                message: '用户不存在'
            });
        }

        const user = users[0];
        console.log('找到用户:', user.real_name);

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: 'success',
            data: user
        });
    } catch (error) {
        console.error('获取用户信息错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取用户信息失败'
        });
    }
});

// 28. 更新用户个人资料
app.put('/api/miniapp/users/profile', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        console.log('========== 更新用户个人资料 ==========');
        console.log('用户ID:', userId);
        console.log('请求数据:', req.body);

        const { real_name, phone, email, department, student_id } = req.body;
        const pool = require('./config/database');

        const updateFields = [];
        const updateValues = [];

        if (real_name !== undefined) { updateFields.push('real_name = ?'); updateValues.push(real_name); }
        if (phone !== undefined) { updateFields.push('phone = ?'); updateValues.push(phone); }
        if (email !== undefined) { updateFields.push('email = ?'); updateValues.push(email); }
        if (department !== undefined) { updateFields.push('department = ?'); updateValues.push(department); }
        if (student_id !== undefined) { updateFields.push('student_id = ?'); updateValues.push(student_id); }

        if (updateFields.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '没有要更新的字段'
            });
        }

        updateFields.push('updated_at = CURRENT_TIMESTAMP');
        updateValues.push(userId);

        const [result] = await pool.execute(
            `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        console.log('个人资料更新成功，影响行数:', result.affectedRows);

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: '更新个人资料成功'
        });
    } catch (error) {
        console.error('更新用户信息错误:', error);
        res.status(500).json({
            code: 500,
            message: '更新个人资料失败'
        });
    }
});

// 29. 小程序上传头像接口（简化版，实际需要文件上传功能）
app.put('/api/miniapp/users/avatar', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const { avatar_url } = req.body;
        console.log('========== 更新用户头像 ==========');
        console.log('用户ID:', userId);
        console.log('头像URL:', avatar_url);

        if (!avatar_url) {
            return res.status(400).json({
                code: 400,
                message: '请提供头像URL'
            });
        }

        const pool = require('./config/database');

        await pool.execute(
            'UPDATE users SET avatar_url = ?, updated_at = NOW() WHERE id = ?',
            [avatar_url, userId]
        );

        console.log('头像更新成功');

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: '更新头像成功',
            data: {
                avatar_url
            }
        });
    } catch (error) {
        console.error('更新头像错误:', error);
        res.status(500).json({
            code: 500,
            message: '更新头像失败'
        });
    }
});
// ==================== 修改密码接口 ====================
app.post('/api/auth/change-password', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        const { old_password, new_password } = req.body;

        console.log('========== 修改密码 ==========');
        console.log('用户ID:', userId);
        console.log('请求的原密码:', old_password);
        console.log('请求的新密码:', new_password);

        if (!old_password || !new_password) {
            return res.status(400).json({
                code: 400,
                message: '请填写原密码和新密码'
            });
        }

        if (new_password.length < 6) {
            return res.status(400).json({
                code: 400,
                message: '新密码至少6位'
            });
        }

        const pool = require('./config/database');

        // 获取用户信息
        const [users] = await pool.execute(
            'SELECT * FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            console.log('用户不存在');
            return res.status(404).json({
                code: 404,
                message: '用户不存在'
            });
        }

        const user = users[0];
        console.log('=== 用户信息 ===');
        console.log('用户名:', user.username);
        console.log('数据库中存储的密码:', user.password);
        console.log('================');

        // 检查是否是bcrypt hash
        const isBcryptHash = user.password &&
            (user.password.startsWith('$2a$') ||
                user.password.startsWith('$2b$') ||
                user.password.startsWith('$2y$'));

        console.log('是否是bcrypt hash:', isBcryptHash);

        let isPasswordValid = false;

        if (isBcryptHash) {
            // 使用bcrypt验证
            console.log('使用bcrypt验证密码...');
            isPasswordValid = await bcrypt.compare(old_password, user.password);
            console.log('bcrypt验证结果:', isPasswordValid);
        } else {
            // 直接比较明文
            console.log('使用明文比较...');
            isPasswordValid = (old_password === user.password);
            console.log('明文比较结果:', isPasswordValid);
        }

        if (!isPasswordValid) {
            console.log('❌ 密码验证失败');
            return res.status(401).json({
                code: 401,
                message: '原密码错误'
            });
        }

        console.log('✅ 原密码验证成功');

        // ✅ ✅ ✅ 关键修改：存储明文密码而不是加密的
        console.log('存储明文新密码:', new_password);

        const [result] = await pool.execute(
            'UPDATE users SET password = ?, updated_at = NOW() WHERE id = ?',
            [new_password, userId]  // ✅ 存储明文密码
        );

        console.log(`用户 ${userId} 修改密码成功，新密码: ${new_password}`);

        res.json({
            code: 200,
            message: '密码修改成功'
        });

    } catch (error) {
        console.error('修改密码错误:', error);
        res.status(500).json({
            code: 500,
            message: '密码修改失败',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});
// ==================== 队员与任务相关接口 ====================

// 30. 获取队员列表接口（用于任务分配）
app.get('/api/miniapp/members/available', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        console.log('========== 获取队员列表 ==========');
        console.log('用户ID:', userId);

        const pool = require('./config/database');

        // 检查用户权限（必须是队长）
        const [user] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (user.length === 0 || !['team_leader', 'admin'].includes(user[0].role)) {
            console.log('权限不足，需要队长权限');
            return res.status(403).json({
                code: 403,
                message: '需要队长权限'
            });
        }

        // 获取所有队员（team_member和team_leader）
        const [members] = await pool.execute(
            `SELECT u.*, 
        (SELECT COUNT(*) FROM tasks t WHERE t.assigned_to = u.id AND t.status IN ('pending', 'in_progress')) as task_count,
        (SELECT COUNT(*) FROM tasks t WHERE t.assigned_to = u.id AND t.status = 'completed') as completed_count
       FROM users u
       WHERE u.role IN ('team_member', 'team_leader')
       AND u.status = 'active'
       ORDER BY u.role DESC, u.created_at`
        );

        console.log(`获取到 ${members.length} 名队员`);

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: 'success',
            data: {
                members: members
            }
        });
    } catch (error) {
        console.error('获取队员列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取队员列表失败'
        });
    }
});

// 31. 获取用户任务列表（队员权限）
app.get('/api/miniapp/tasks', authenticateToken, async (req, res) => {
    try {
        const userId = req.userId;
        console.log('========== 获取用户任务列表 ==========');
        console.log('用户ID:', userId);

        const pool = require('./config/database');

        // 检查用户权限（必须是队员或队长）
        const [user] = await pool.execute(
            'SELECT role FROM users WHERE id = ?',
            [userId]
        );

        if (user.length === 0 || !['team_member', 'team_leader', 'admin'].includes(user[0].role)) {
            console.log('权限不足，需要队员或队长权限');
            return res.status(403).json({
                code: 403,
                message: '需要队员或队长权限'
            });
        }

        const [tasks] = await pool.execute(
            `SELECT t.*, 
                    u.real_name as assigner_name,
                    c.name as cat_name,
                    ra.cat_name as rescue_cat_name
             FROM tasks t
             LEFT JOIN users u ON t.assigned_by = u.id
             LEFT JOIN cats c ON t.cat_id = c.id
             LEFT JOIN rescue_applications ra ON t.rescue_id = ra.id
             WHERE t.assigned_to = ?
             ORDER BY t.due_date ASC, t.priority DESC`,
            [userId]
        );

        console.log(`获取到 ${tasks.length} 条任务`);

        res.setHeader('Content-Type', 'application/json');
        res.json({
            code: 200,
            message: 'success',
            data: {
                list: tasks
            }
        });
    } catch (error) {
        console.error('获取任务列表错误:', error);
        res.status(500).json({
            code: 500,
            message: '获取任务列表失败'
        });
    }
});
// 32. 获取单个任务详情
app.get('/api/miniapp/tasks/:id', authenticateToken, async (req, res) => {
    console.log('========== 获取任务详情开始 ==========');
    console.log('请求参数:', req.params);
    console.log('用户ID:', req.userId);

    try {
        const taskId = req.params.id;
        const userId = req.userId;

        // 获取数据库连接池
        const pool = getDBConnection();

        // 1. 先检查用户是否存在
        const [users] = await pool.execute(
            'SELECT id, role FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            console.log('❌ 用户不存在:', userId);
            return res.status(401).json({
                code: 401,
                message: '用户不存在'
            });
        }

        const userRole = users[0].role;
        console.log('用户角色:', userRole);

        // 2. 构建查询SQL - 根据你的tasks表结构调整
        let query = `
            SELECT 
                t.*,
                u1.real_name as assigned_by_name,
                u1.phone as assigned_by_phone,
                u2.real_name as assigned_to_name,
                u2.phone as assigned_to_phone,
                ra.cat_name as rescue_cat_name,
                ra.location as rescue_location,
                ra.situation as rescue_situation,
                ra.photos as rescue_photos,
                c.name as cat_name,
                c.breed as cat_breed,
                c.age as cat_age,
                c.gender as cat_gender
            FROM tasks t
            LEFT JOIN users u1 ON t.assigned_by = u1.id
            LEFT JOIN users u2 ON t.assigned_to = u2.id
            LEFT JOIN rescue_applications ra ON t.rescue_id = ra.id
            LEFT JOIN cats c ON t.cat_id = c.id
            WHERE t.id = ?
        `;

        let params = [taskId];

        // 3. 如果是队员，只能查看自己的任务
        if (userRole === 'team_member') {
            query += ' AND (t.assigned_to = ? OR t.assigned_by = ?)';
            params.push(userId, userId);
        }

        console.log('执行的SQL:', query);
        console.log('参数:', params);

        // 4. 执行查询
        const [tasks] = await pool.execute(query, params);

        console.log('查询结果数量:', tasks.length);

        if (tasks.length === 0) {
            console.log('❌ 任务不存在或无权限');
            return res.status(404).json({
                code: 404,
                message: '任务不存在或无权访问'
            });
        }

        const task = tasks[0];
        console.log('找到任务:', task.title);

        // 5. 处理照片数据（如果有）
        if (task.rescue_photos && typeof task.rescue_photos === 'string') {
            try {
                task.rescue_photos = JSON.parse(task.rescue_photos);
            } catch (e) {
                task.rescue_photos = [];
                console.log('解析rescue_photos失败:', e.message);
            }
        } else {
            task.rescue_photos = task.rescue_photos || [];
        }

        if (task.photos && typeof task.photos === 'string') {
            try {
                task.photos = JSON.parse(task.photos);
            } catch (e) {
                task.photos = [];
                console.log('解析photos失败:', e.message);
            }
        } else {
            task.photos = task.photos || [];
        }

        // 6. 返回成功响应
        console.log('✅ 任务详情获取成功');

        return res.json({
            code: 200,
            message: 'success',
            data: task
        });

    } catch (error) {
        console.error('❌ 获取任务详情错误详情:', error);
        console.error('错误堆栈:', error.stack);

        return res.status(500).json({
            code: 500,
            message: '获取任务详情失败',
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
});
// ==================== 健康检查 ====================
app.get('/api/health', (req, res) => {
    res.json({
        code: 200,
        message: '服务器运行正常',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// ==================== 404处理 ====================
app.use('/api/*', (req, res) => {
    console.log(`❌ 404: API路由不存在 ${req.method} ${req.originalUrl}`);
    res.status(404).json({
        code: 404,
        message: 'API接口不存在',
        path: req.originalUrl,
        timestamp: new Date().toISOString()
    });
});

// ==================== 错误处理 ====================
app.use((err, req, res, next) => {
    console.error('🔥 错误详情:', {
        message: err.message,
        code: err.code,
        type: err.type,
        stack: err.stack
    });

    // PayloadTooLargeError 特殊处理
    if (err.type === 'entity.too.large') {
        return res.status(413).json({
            code: 413,
            message: '请求体太大',
            limit: err.limit,
            length: err.length
        });
    }

    res.status(500).json({
        code: 500,
        message: '服务器错误: ' + err.message
    });
});
app.get('/images/:filename', (req, res) => {
    const filename = req.params.filename;
    const filepath = path.join(__dirname, 'public', 'images', filename);

    console.log('请求图片:', filename, '路径:', filepath);

    // 如果文件不存在，返回默认图片
    if (!fs.existsSync(filepath)) {
        console.log('图片不存在，返回默认图片');
        const defaultImage = path.join(__dirname, 'public', 'images', 'default-cat.jpg');

        // 如果默认图片也不存在，返回404
        if (!fs.existsSync(defaultImage)) {
            res.status(404).send('Image not found');
            return;
        }

        res.sendFile(defaultImage);
        return;
    }

    // 发送图片文件
    res.sendFile(filepath);
});


// 文件上传接口
app.post('/api/upload/avatar', authenticateToken, upload.single('avatar'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                code: 400,
                message: '请选择要上传的图片'
            });
        }

        const userId = req.userId;
        const avatarUrl = `/uploads/avatars/${req.file.filename}`;

        // 更新数据库中的头像URL
        const pool = require('./config/database');
        await pool.execute(
            'UPDATE users SET avatar_url = ?, updated_at = NOW() WHERE id = ?',
            [avatarUrl, userId]
        );

        console.log(`用户 ${userId} 头像上传成功: ${avatarUrl}`);

        res.json({
            code: 200,
            message: '头像上传成功',
            data: {
                avatar_url: avatarUrl
            }
        });
    } catch (error) {
        console.error('头像上传错误:', error);
        res.status(500).json({
            code: 500,
            message: '头像上传失败'
        });
    }
});

const PORT = process.env.PORT || 3000;

// 检查数据库连接
pool.getConnection()
    .then(connection => {
        console.log('✅ 数据库连接成功');
        connection.release();

        app.listen(PORT, () => {
            console.log(`✅ 服务器运行在 http://localhost:${PORT}`);
            console.log(`🌐 打开浏览器访问 http://localhost:${PORT}`);
            console.log(`🔧 API状态检查: http://localhost:${PORT}/api/status`);

            console.log('\n🎯 测试账号:');
            console.log('   管理员后台: http://localhost:${PORT}/admin.html');
            console.log('       账号: username: admin, password: 123456');
            console.log('   队长后台: http://localhost:${PORT}/team-leader.html');
            console.log('       账号: username: team_leader1, password: 123456');
            console.log('   队员后台: http://localhost:${PORT}/member-dashboard.html');
            console.log('       账号: username: team_member1, password: 123456');
            console.log('       或访问: http://localhost:${PORT}/login-member.html');

            console.log('\n📁 主要API端点:');
            console.log('   管理员API: /api/users, /api/cats, /api/notifications');
            console.log('   队长API:   /api/team-leader/*');
            console.log('   队员API:   /api/member/*');
            console.log('   小程序API: /api/miniapp/*');

            console.log('\n🔐 认证路由:');
            console.log('   后台登录: /api/auth/login');
            console.log('   队员登录: /api/auth/member-login');
            console.log('   小程序登录: /api/auth/login-miniapp');
        });
    })
    .catch(err => {
        console.error('❌ 数据库连接失败:', err.message);
        console.log('请检查:');
        console.log('1. MySQL服务是否启动');
        console.log('2. 数据库配置是否正确（检查./config/database.js）');
        console.log('3. 数据库名、用户名、密码是否正确');
        process.exit(1);
    });