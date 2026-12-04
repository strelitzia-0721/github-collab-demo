<?php defined('BASEPATH') or exit('No direct script access allowed');
class Migration_Add_companion_workflow extends CI_Migration
{
    public function up(): void
    {
        $schema = file_get_contents(__DIR__.'/../../../integration/schema.sql');
        foreach (explode(';', $schema) as $sql) {
            if (trim($sql) !== '') $this->db->query($sql);
        }
    }
    public function down(): void
    {
        foreach (['companion_orders', 'companion_slots', 'companion_links', 'companion_members'] as $table) {
            $this->dbforge->drop_table($table, true);
        }
    }
}