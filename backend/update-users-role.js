const mysql = require('mysql2/promise');

async function updateUserRoles() {
    try {
        // 尝试无密码连接
        let connection;
        try {
            connection = await mysql.createConnection({
                host: 'localhost',
                user: 'root',
                database: 'campus_cat_system'
            });
            console.log('✅ 使用无密码连接成功');
        } catch (noPasswordError) {
            // 如果无密码失败，尝试有密码
            try {
                connection = await mysql.createConnection({
                    host: 'localhost',
                    user: 'root',
                    password: '123456', // 常见密码
                    database: 'campus_cat_system'
                });
                console.log('✅ 使用密码123456连接成功');
            } catch (passwordError) {
                console.error('❌ 数据库连接失败');
                console.log('请检查：');
                console.log('1. MySQL服务是否启动');
                console.log('2. root用户密码是什么？');
                console.log('3. 数据库 campus_cat_system 是否存在');
                return;
            }
        }

        console.log('开始更新用户角色...');

        // 首先查看当前所有用户
        const [currentUsers] = await connection.execute(
            'SELECT username, real_name, role FROM users ORDER BY role'
        );

        console.log('\n👥 更新前的用户列表：');
        console.log('用户名 | 姓名 | 角色');
        console.log('-'.repeat(40));
        currentUsers.forEach(user => {
            console.log(`${user.username} | ${user.real_name} | ${user.role}`);
        });

        // 更新角色：student001 和 student002 改为 team_member（队员）
        const [result] = await connection.execute(
            `UPDATE users SET role = 'team_member' 
       WHERE username IN ('student001', 'student002')`
        );

        console.log(`\n✅ 已更新 ${result.affectedRows} 个用户的角色为队员`);

        // 显示更新后的用户
        const [updatedUsers] = await connection.execute(
            'SELECT username, real_name, role FROM users ORDER BY role'
        );

        console.log('\n👥 更新后的用户列表：');
        console.log('用户名 | 姓名 | 角色 | 可登录网页端');
        console.log('-'.repeat(60));

        const allowedRoles = ['admin', 'team_leader', 'team_member'];
        updatedUsers.forEach(user => {
            const canLogin = allowedRoles.includes(user.role) ? '✅' : '❌';
            console.log(`${user.username} | ${user.real_name} | ${user.role} | ${canLogin}`);
        });

        console.log('\n🎯 现在可以登录网页端的账号：');
        console.log('1. admin / 123456 - 系统管理员');
        console.log('2. team_leader1 / 123456 - 爱猫队长');
        console.log('3. student001 / 123456 - 爱猫队员');
        console.log('4. student002 / 123456 - 爱猫队员');

        await connection.end();

    } catch (error) {
        console.error('更新失败:', error.message);
    }
}

updateUserRoles();