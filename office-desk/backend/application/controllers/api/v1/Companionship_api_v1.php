<?php defined('BASEPATH') or exit('No direct script access allowed');

require_once APPPATH.'helpers/companion_match_helper.php';

/**
 * Read-only API used by the “智伴夕阳” companionship appointment admin page.
 *
 * This controller deliberately exposes only GET operations. Booking, elderly
 * confirmation and student acceptance remain owned by their respective
 * services; the admin page only observes the shared appointment record.
 */
class Companionship_api_v1 extends EA_Controller
{
    private const STATUS_LABELS = [
        'pending' => '等待老人确认',
        'confirmed' => '等待学生接单',
        'accepted' => '已接单',
        'rejected' => '已拒绝',
        'cancelled' => '已取消',
        'rescheduled' => '已改期',
        'completed' => '已完成',
    ];

    public function __construct()
    {
        parent::__construct();

        $this->load->library('api');

        $this->api->auth();
    }

    /**
     * GET /api/v1/companionship/appointments
     */
    public function index(): void
    {
        try {
            $order_no = ltrim(trim((string) request('orderNo', '')), '#');
            $status_filter = trim((string) request('status', ''));

            $query = $this->appointmentQuery();

            if ($order_no !== '') {
                $query->like('a.hash', $order_no);
            }

            $rows = $query
                ->order_by('a.update_datetime', 'DESC')
                ->order_by('a.id', 'DESC')
                ->get()
                ->result_array();

            $items = [];

            foreach ($rows as $row) {
                $item = $this->serializeAppointment($row);

                if ($status_filter !== '' && $item['statusKey'] !== $status_filter) {
                    continue;
                }

                $items[] = $item;
            }

            $this->respond($items, count($items));
        } catch (Throwable $e) {
            json_exception($e);
        }
    }

    /**
     * GET /api/v1/companionship/appointments/:orderNo
     */
    public function show(?string $order_no = null): void
    {
        try {
            if (!$order_no) {
                json_response(['message' => '订单号不能为空'], 400);

                return;
            }

            $row = $this->appointmentQuery()
                ->where('a.hash', ltrim($order_no, '#'))
                ->limit(1)
                ->get()
                ->row_array();

            if (!$row) {
                json_response(['message' => '未找到该陪伴预约'], 404);

                return;
            }

            json_response($this->serializeAppointment($row));
        } catch (Throwable $e) {
            json_exception($e);
        }
    }

    private function appointmentQuery(): CI_DB_query_builder
    {
        return $this->db
            ->select(
                'a.id, a.hash, a.book_datetime, a.create_datetime, a.update_datetime, ' .
                    'a.start_datetime, a.end_datetime, a.location AS appointment_location, ' .
                    'a.status, a.id_services, a.notes, a.id_users_customer, a.id_users_provider, ' .
                    's.name AS service_name, s.location AS service_location, ' .
                    'c.first_name AS customer_first_name, c.last_name AS customer_last_name, ' .
                    'c.city AS customer_city, ' .
                    'p.first_name AS provider_first_name, p.last_name AS provider_last_name',
            )
            ->from('appointments a')
            ->join('services s', 's.id = a.id_services', 'left')
            ->join('users c', 'c.id = a.id_users_customer', 'left')
            ->join('users p', 'p.id = a.id_users_provider', 'left')
            ->where('a.is_unavailability', false);
    }

    private function serializeAppointment(array $row): array
    {
        $metadata = $this->extractMetadata($row['notes'] ?? '');
        $status_key = $this->normalizeStatus($row['status'] ?? '', $metadata);
        $customer_name = $this->joinName(
            $row['customer_first_name'] ?? '',
            $row['customer_last_name'] ?? '',
        );
        $provider_name = $this->joinName(
            $row['provider_first_name'] ?? '',
            $row['provider_last_name'] ?? '',
        );

        $initiator = $this->normalizeActor($metadata['initiator'] ?? null);
        $elder = $this->normalizeActor($metadata['elder'] ?? null);
        $student = $this->normalizeActor($metadata['student'] ?? null);

        $initiator_name = $this->maskedName($initiator['displayName'] ?: $customer_name);
        $elder_name = $this->maskedName($elder['displayName'] ?: $customer_name);
        $provider_masked_name = $this->maskedName($provider_name);

        $elder_confirmed = $this->nullableBool($elder['confirmed'] ?? null);
        $student_accepted = $this->nullableBool($student['accepted'] ?? null);

        if ($elder_confirmed === null && in_array($status_key, ['confirmed', 'accepted', 'completed'], true)) {
            $elder_confirmed = true;
        }

        if ($elder_confirmed === null && $status_key === 'rejected') {
            $elder_confirmed = false;
        }

        if ($student_accepted === null && $status_key === 'accepted') {
            $student_accepted = true;
        }

        if ($student_accepted === null && $status_key === 'completed') {
            $student_accepted = true;
        }

        if ($student_accepted === null && in_array($status_key, ['pending', 'confirmed', 'cancelled'], true)) {
            $student_accepted = false;
        }

        if ($student_accepted === null && $status_key === 'rejected') {
            $student_accepted = false;
        }

        // The family/student services may supply an already-public virtual
        // display alias (for example "学生甲"). Provider records fall back to
        // masked names because those may contain real personal information.
        $student_name = $student_accepted === true
            ? ($student['displayName'] ?: $this->maskedName($provider_name))
            : null;

        $community = $this->firstValue([
            $metadata['community'] ?? null,
            $row['appointment_location'] ?? null,
            $row['service_location'] ?? null,
            $row['customer_city'] ?? null,
        ]);

        $initiated_at = $this->firstValue([
            $initiator['at'] ?? null,
            $row['book_datetime'] ?? null,
            $row['create_datetime'] ?? null,
        ]);

        $candidate = null;
        $urgent = isset($metadata['latestStart']);
        if ($status_key === 'confirmed' && !$urgent && isset($metadata['community']) && $this->db->table_exists('companion_slots')) {
            [$sql, $args] = companionEligibilityQuery($row + ['community' => $metadata['community']]);
            $candidate = (bool) $this->db->query($sql, $args)->row_array();
        }
        $match = companionMatchState($status_key, $urgent, $candidate);
        $expired = $urgent && in_array($status_key, ['pending','confirmed'], true) && $metadata['latestStart'] <= (new DateTimeImmutable('now', new DateTimeZone('Asia/Shanghai')))->format('Y-m-d H:i:s');
        $plain_note = $this->plainNote($row['notes'] ?? '');

        return [
            'orderNo' => (string) ($row['hash'] ?: $row['id']),
            'serviceName' => $row['service_name'] ?: '未记录服务',
            'place' => $row['appointment_location'] ?: $community,
            'bookingType' => $urgent ? 'today' : 'scheduled',
            'latestStart' => $metadata['latestStart'] ?? null,
            'duration' => $metadata['duration'] ?? null,
            'community' => $community ?: '未记录社区',
            'startAt' => $row['start_datetime'] ?? null,
            'endAt' => $row['end_datetime'] ?? null,
            'elderlyDisplayName' => $elder_name ?: '未记录老人',
            'statusKey' => $status_key,
            'matchState' => $match,
            'statusLabel' => companionClosureLabel($status_key, $metadata['closure'] ?? [], companionStatusLabel($status_key, $match, $expired)),
            'statusRaw' => (string) ($row['status'] ?? ''),
            'studentDisplayName' => $student_name ?: null,
            'recommendedStudentDisplayName' => $provider_masked_name ?: null,
            'initiator' => [
                'displayName' => $initiator_name ?: '未记录发起人',
                'relation' => $initiator['relation'] ?: '预约人（关系未记录）',
                'initiatedAt' => $initiated_at,
            ],
            'elder' => [
                'displayName' => $elder_name ?: '未记录老人',
                'confirmed' => $elder_confirmed,
                'confirmedAt' => $this->firstValue([
                    $elder['confirmedAt'] ?? null,
                    $elder['at'] ?? null,
                ]),
            ],
            'student' => [
                'displayName' => $student_name ?: null,
                'accepted' => $student_accepted,
                'acceptedAt' => $this->firstValue([
                    $student['acceptedAt'] ?? null,
                    $student['at'] ?? null,
                ]),
            ],
            'operationTimes' => [
                'bookedAt' => $row['book_datetime'] ?? null,
                'createdAt' => $row['create_datetime'] ?? null,
                'updatedAt' => $row['update_datetime'] ?? null,
            ],
            'note' => $plain_note,
            'contractVersion' => 'companionship.v1',
            'dataSource' => 'easyappointments.appointments',
        ];
    }

    /**
     * Optional metadata is stored as JSON in appointment.notes. Existing plain
     * text notes remain valid and are returned separately as a display note.
     */
    private function extractMetadata(string $notes): array
    {
        $decoded = json_decode($notes, true);

        if (!is_array($decoded)) {
            return [];
        }

        $metadata = $decoded['companionship'] ?? $decoded;

        return is_array($metadata) ? $metadata : [];
    }

    private function plainNote(string $notes): ?string
    {
        $decoded = json_decode($notes, true);

        if (!is_array($decoded)) {
            return trim($notes) ?: null;
        }

        $note = $decoded['companionship']['userNote'] ?? $decoded['userNote'] ?? null;

        return is_scalar($note) && trim((string) $note) !== '' ? trim((string) $note) : null;
    }

    private function normalizeStatus(string $raw_status, array $metadata): string
    {
        $explicit = strtolower(trim((string) ($metadata['statusKey'] ?? '')));
        $status = strtolower(trim($raw_status));

        $normalized = match ($status) {
            'booked', 'pending', 'draft', '待接单', '待确认' => 'pending',
            'confirmed', '已确认' => 'confirmed',
            'accepted', 'matched', 'assigned', '已接单' => 'accepted',
            'rejected', 'declined', 'refused', '已拒绝' => 'rejected',
            'cancelled', 'canceled', '已取消' => 'cancelled',
            'completed' => 'completed',
            'rescheduled' => 'rescheduled',
            default => null,
        };

        if ($normalized !== null) {
            return $normalized;
        }

        return array_key_exists($explicit, self::STATUS_LABELS) ? $explicit : 'pending';
    }

    private function normalizeActor(mixed $actor): array
    {
        if (is_string($actor)) {
            return ['displayName' => trim($actor)];
        }

        if (!is_array($actor)) {
            return [];
        }

        return [
            'displayName' => trim((string) ($actor['displayName'] ?? $actor['name'] ?? '')),
            'relation' => trim((string) ($actor['relation'] ?? '')),
            'confirmed' => $actor['confirmed'] ?? null,
            'accepted' => $actor['accepted'] ?? null,
            'at' => $actor['at'] ?? null,
            'confirmedAt' => $actor['confirmedAt'] ?? null,
            'acceptedAt' => $actor['acceptedAt'] ?? null,
        ];
    }

    private function maskedName(string $name): ?string
    {
        $name = trim($name);

        if ($name === '') {
            return null;
        }

        $characters = preg_split('//u', $name, -1, PREG_SPLIT_NO_EMPTY);

        if ($characters === false || count($characters) === 0) {
            return '*';
        }

        if (count($characters) === 1) {
            return $characters[0] . '*';
        }

        return $characters[0] . str_repeat('*', count($characters) - 1);
    }

    private function joinName(string $first_name, string $last_name): string
    {
        return trim($first_name . $last_name);
    }

    private function firstValue(array $values): ?string
    {
        foreach ($values as $value) {
            if (is_scalar($value) && trim((string) $value) !== '') {
                return trim((string) $value);
            }
        }

        return null;
    }

    private function nullableBool(mixed $value): ?bool
    {
        if (is_bool($value)) {
            return $value;
        }

        if (is_int($value)) {
            return $value === 1;
        }

        if (!is_string($value)) {
            return null;
        }

        return match (strtolower(trim($value))) {
            '1', 'true', 'yes', 'accepted', 'confirmed' => true,
            '0', 'false', 'no', 'rejected', 'declined' => false,
            default => null,
        };
    }

    private function respond(array $items, int $total): void
    {
        json_response([
            'items' => $items,
            'total' => $total,
            'dataSource' => 'easyappointments.appointments',
            'contractVersion' => 'companionship.v1',
        ]);
    }
}
