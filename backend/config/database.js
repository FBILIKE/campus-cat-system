const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    database: process.env.DB_NAME || 'campus_cat_system',
    port: process.env.DB_PORT || 3306,
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0
});

// 测试连接
pool.getConnection()
    .then(connection => {
        console.log('✅ 数据库连接成功');
        connection.release();

        // 检查数据
        pool.execute('SELECT COUNT(*) as count FROM users')
            .then(([users]) => {
                console.log(`👤 用户数量: ${users[0].count}`);
            })
            .catch(console.error);

        pool.execute('SELECT COUNT(*) as count FROM cats')
            .then(([cats]) => {
                console.log(`🐱 猫咪数量: ${cats[0].count}`);
            })
            .catch(console.error);
    })
    .catch(error => {
        console.error('❌ 数据库连接失败:', error.message);
        console.log('\n💡 请确保：');
        console.log('1. MySQL服务已启动');
        console.log('2. 已创建数据库: campus_cat_system');
        console.log('3. 已执行提供的SQL初始化脚本');
        console.log('4. 数据库用户密码正确');
    });

module.exports = pool;