<?php defined('BASEPATH') or exit('No direct script access allowed');

/**
 * Auth API v1 controller.
 *
 * 给管理台（Vben）用的账号登录接口，复用 Easy!Appointments 的 ea_users 账号体系。
 * Token 为 HMAC 签名的轻量 JWT（HS256），不引入新表。
 */
class Auth_api_v1 extends EA_Controller
{
    private const TTL = 604800; // 7 days

    public function __construct()
    {
        parent::__construct();

        $this->load->model('admins_model');
        $this->load->model('providers_model');
        $this->load->model('secretaries_model');
    }

    private function secret(): string
    {
        $token = setting('api_token');

        return $token ?: 'easyappointments-dev-secret';
    }

    private function b64(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private function unb64(string $data): string
    {
        return base64_decode(strtr($data, '-_', '+/'));
    }

    private function issue_token(int $user_id): string
    {
        $payload = $this->b64(json_encode(['uid' => $user_id, 'exp' => time() + self::TTL]));

        $signature = $this->b64(hash_hmac('sha256', $payload, $this->secret(), true));

        return $payload . '.' . $signature;
    }

    private function read_token(): ?array
    {
        $header = $this->input->get_request_header('Authorization', true);

        if (!$header || stripos($header, 'Bearer ') !== 0) {
            return null;
        }

        $token = trim(substr($header, 7));

        $parts = explode('.', $token);

        if (count($parts) !== 2) {
            return null;
        }

        $expected = $this->b64(hash_hmac('sha256', $parts[0], $this->secret(), true));

        if (!hash_equals($expected, $parts[1])) {
            return null;
        }

        $payload = json_decode($this->unb64($parts[0]), true);

        if (!is_array($payload) || empty($payload['exp']) || $payload['exp'] < time()) {
            return null;
        }

        return $payload;
    }

    private function profile(array $user): array
    {
        return [
            'id' => (int)$user['id'],
            'username' => $user['username'],
            'realName' => trim(($user['first_name'] ?? '') . ($user['last_name'] ?? '')),
            'email' => $user['email'] ?? '',
            'roleId' => (int)$user['id_roles'],
        ];
    }

    /**
     * POST /api/v1/auth/login
     */
    public function login(): void
    {
        try {
            $payload = request();

            $username = trim((string)($payload['username'] ?? ''));

            $password = (string)($payload['password'] ?? '');

            if ($username === '' || $password === '') {
                json_response(['message' => '用户名和密码不能为空'], 400);

                return;
            }

            $user = $this->db
                ->select('u.*, s.username, s.password, s.salt')
                ->from('users u')
                ->join('user_settings s', 's.id_users = u.id')
                ->where('s.username', $username)
                ->get()
                ->row_array();

            if (!$user || !password_verify($password, $user['password'])) {
                json_response(['message' => '用户名或密码错误'], 401);

                return;
            }

            if (!in_array((int)$user['id_roles'], [1, 2, 4], true)) {
                json_response(['message' => '该账号没有后台登录权限'], 403);

                return;
            }

            json_response([
                'accessToken' => $this->issue_token((int)$user['id']),
                'user' => $this->profile($user),
            ]);
        } catch (Throwable $e) {
            json_exception($e);
        }
    }

    /**
     * GET /api/v1/auth/me
     */
    public function me(): void
    {
        try {
            $payload = $this->read_token();

            if (!$payload) {
                json_response(['message' => '未登录或登录已过期'], 401);

                return;
            }

            $user = $this->db
                ->select('u.*, s.username')
                ->from('users u')
                ->join('user_settings s', 's.id_users = u.id')
                ->where('u.id', (int)$payload['uid'])
                ->get()
                ->row_array();

            if (!$user) {
                json_response(['message' => '用户不存在'], 401);

                return;
            }

            json_response($this->profile($user));
        } catch (Throwable $e) {
            json_exception($e);
        }
    }
}