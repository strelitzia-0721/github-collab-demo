<?php defined('BASEPATH') or exit('No direct script access allowed');
class Migration_Add_companion_registration extends CI_Migration
{
    public function up(): void
    {
        $schema = file_get_contents(__DIR__.'/../../../integration/identity.sql');
        foreach (explode(';', $schema) as $sql) {
            if (trim($sql) !== '') $this->db->query($sql);
        }
    }
    public function down(): void
    {
        foreach (['companion_invites', 'companion_signups'] as $table) {
            $this->dbforge->drop_table($table, true);
        }
    }
}