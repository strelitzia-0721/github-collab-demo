-- 智伴夕阳 · 陪伴预约只读联调数据
-- 适用：Easy!Appointments 初始化后的本地/测试数据库。
-- 所有姓名、账号、订单均为演示数据。

START TRANSACTION;

DELETE older
FROM ea_settings AS older
JOIN ea_settings AS newer
    ON newer.name = older.name
   AND newer.id > older.id
WHERE older.name = 'api_token';

UPDATE ea_settings
SET value = 'demo-companionship-token-2026'
WHERE name = 'api_token';

INSERT INTO ea_settings (name, value)
SELECT 'api_token', 'demo-companionship-token-2026'
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM ea_settings WHERE name = 'api_token'
);

UPDATE ea_settings
SET value = '["Booked","Confirmed","Accepted","Rejected","Cancelled"]'
WHERE name = 'appointment_status_options';

UPDATE ea_settings
SET value = 'Asia/Shanghai'
WHERE name = 'default_timezone';

UPDATE ea_services
SET name = '陪伴陪诊',
    duration = 120,
    location = '幸福社区'
WHERE id = 1;

UPDATE ea_users
SET first_name = '学生',
    last_name = '甲',
    email = 'student.a@example.invalid',
    timezone = 'Asia/Shanghai',
    language = 'chinese'
WHERE id = 2;

UPDATE ea_users
SET first_name = '家属',
    last_name = '王先生',
    email = 'family.demo@example.invalid',
    city = '幸福社区',
    timezone = 'Asia/Shanghai',
    language = 'chinese'
WHERE id = 3;

-- 本地联调不发送邮件，避免 Windows 上的本地 mail transport 阻塞预约请求。
UPDATE ea_user_settings
SET notifications = 0;

-- 创建第二个符合条件的学生虚拟账号。
INSERT INTO ea_users (
    create_datetime,
    update_datetime,
    first_name,
    last_name,
    email,
    mobile_number,
    phone_number,
    address,
    city,
    state,
    zip_code,
    notes,
    timezone,
    language,
    custom_field_1,
    custom_field_2,
    custom_field_3,
    custom_field_4,
    custom_field_5,
    is_private,
    ldap_dn,
    id_roles
)
SELECT
    NOW(),
    NOW(),
    '学生',
    '乙',
    'student.b@example.invalid',
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    '虚拟学生账号',
    'Asia/Shanghai',
    'chinese',
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0,
    NULL,
    2
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM ea_users WHERE email = 'student.b@example.invalid'
);

CREATE TEMPORARY TABLE tmp_student_settings AS
SELECT * FROM ea_user_settings WHERE id_users = 2;

UPDATE tmp_student_settings
SET id_users = (
        SELECT id FROM ea_users WHERE email = 'student.b@example.invalid' LIMIT 1
    ),
    username = 'student_b';

INSERT INTO ea_user_settings
SELECT * FROM tmp_student_settings
WHERE id_users IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM ea_user_settings WHERE username = 'student_b'
  );

DROP TEMPORARY TABLE tmp_student_settings;

-- 创建后台演示管理员：demo_admin / DemoAdmin2026!
INSERT INTO ea_users (
    create_datetime,
    update_datetime,
    first_name,
    last_name,
    email,
    mobile_number,
    phone_number,
    address,
    city,
    state,
    zip_code,
    notes,
    timezone,
    language,
    custom_field_1,
    custom_field_2,
    custom_field_3,
    custom_field_4,
    custom_field_5,
    is_private,
    ldap_dn,
    id_roles
)
SELECT
    NOW(),
    NOW(),
    '虚拟管理员',
    '演示',
    'demo.admin@example.invalid',
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    '仅供陪伴预约后台演示',
    'Asia/Shanghai',
    'chinese',
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0,
    NULL,
    1
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM ea_user_settings WHERE username = 'demo_admin'
);

CREATE TEMPORARY TABLE tmp_admin_settings AS
SELECT * FROM ea_user_settings WHERE id_users = 1;

UPDATE tmp_admin_settings
SET id_users = (
        SELECT id FROM ea_users WHERE email = 'demo.admin@example.invalid' LIMIT 1
    ),
    username = 'demo_admin',
    password = '$2y$10$Mf1QHbQLSf4WMJwcz4Ii0.Ln1xTPSaFBp0dO//GvuIUhnNpMQYSNm',
    salt = '';

INSERT INTO ea_user_settings
SELECT * FROM tmp_admin_settings
WHERE id_users IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM ea_user_settings WHERE username = 'demo_admin'
  );

DROP TEMPORARY TABLE tmp_admin_settings;

SET @student_a = 2;
SET @student_b = (
    SELECT id FROM ea_users WHERE email = 'student.b@example.invalid' LIMIT 1
);
SET @family = 3;
SET @service = 1;

DELETE FROM ea_appointments
WHERE hash IN (
    'ZBXY-DAY1-A-20261202',
    'ZBXY-DAY1-B-20261202',
    'ZBXY-DAY1-C-20261202',
    'ZBXY-DAY1-D-20261202'
);

INSERT INTO ea_appointments (
    create_datetime,
    update_datetime,
    book_datetime,
    start_datetime,
    end_datetime,
    location,
    meeting_link,
    notes,
    hash,
    color,
    status,
    is_unavailability,
    id_users_provider,
    id_users_customer,
    id_services,
    id_google_calendar,
    id_caldav_calendar
) VALUES
(
    '2026-12-02 08:30:00',
    '2026-12-02 09:10:00',
    '2026-12-02 08:30:00',
    '2026-12-05 09:00:00',
    '2026-12-05 11:00:00',
    '幸福社区',
    NULL,
    '{"companionship":{"statusKey":"accepted","community":"幸福社区","initiator":{"displayName":"家属王先生","relation":"家属（儿子）","at":"2026-12-02 08:30:00"},"elder":{"displayName":"李奶奶","confirmed":true,"confirmedAt":"2026-12-02 08:40:00"},"student":{"displayName":"学生甲","accepted":true,"acceptedAt":"2026-12-02 09:10:00"},"userNote":"场景A：家属代约，老人同意，学生甲接单"}}',
    'ZBXY-DAY1-A-20261202',
    '#67c23a',
    'Accepted',
    0,
    @student_a,
    @family,
    @service,
    NULL,
    NULL
),
(
    '2026-12-02 08:35:00',
    '2026-12-02 09:00:00',
    '2026-12-02 08:35:00',
    '2026-12-05 13:00:00',
    '2026-12-05 15:00:00',
    '幸福社区',
    NULL,
    '{"companionship":{"statusKey":"rejected","community":"幸福社区","initiator":{"displayName":"家属赵女士","relation":"家属（女儿）","at":"2026-12-02 08:35:00"},"elder":{"displayName":"周爷爷","confirmed":false,"confirmedAt":"2026-12-02 09:00:00"},"student":{"displayName":null,"accepted":false,"acceptedAt":null},"userNote":"场景B：老人拒绝，学生端不可见"}}',
    'ZBXY-DAY1-B-20261202',
    '#f56c6c',
    'Rejected',
    0,
    @student_a,
    @family,
    @service,
    NULL,
    NULL
),
(
    '2026-12-02 09:20:00',
    '2026-12-02 09:20:00',
    '2026-12-02 09:20:00',
    '2026-12-06 23:00:00',
    '2026-12-07 01:00:00',
    '守望社区',
    NULL,
    '{"companionship":{"statusKey":"pending","community":"守望社区","initiator":{"displayName":"家属陈先生","relation":"家属（侄子）","at":"2026-12-02 09:20:00"},"elder":{"displayName":"孙奶奶","confirmed":true,"confirmedAt":"2026-12-02 09:25:00"},"student":{"displayName":null,"accepted":false,"acceptedAt":null},"userNote":"场景C：无学生覆盖完整时段，保持待接单"}}',
    'ZBXY-DAY1-C-20261202',
    '#e6a23c',
    'Booked',
    0,
    @student_a,
    @family,
    @service,
    NULL,
    NULL
),
(
    '2026-12-02 10:00:00',
    '2026-12-02 10:15:00',
    '2026-12-02 10:00:00',
    '2026-12-08 09:00:00',
    '2026-12-08 11:00:00',
    '幸福社区',
    NULL,
    '{"companionship":{"statusKey":"accepted","community":"幸福社区","initiator":{"displayName":"家属王先生","relation":"家属（儿子）","at":"2026-12-02 10:00:00"},"elder":{"displayName":"李奶奶","confirmed":true,"confirmedAt":"2026-12-02 10:02:00"},"student":{"displayName":"学生甲","accepted":true,"acceptedAt":"2026-12-02 10:15:00"},"userNote":"场景D：并发接单探测单，当前仅保存最终接单学生"}}',
    'ZBXY-DAY1-D-20261202',
    '#67c23a',
    'Accepted',
    0,
    @student_a,
    @family,
    @service,
    NULL,
    NULL
);

COMMIT;
