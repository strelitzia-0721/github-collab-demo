<?php
$backend=getenv('COMPANION_BACKEND') ?: __DIR__.'/../backend';
require_once $backend.'/config.php';
date_default_timezone_set('Asia/Shanghai');
$db = new PDO('mysql:host='.Config::DB_HOST.';port='.(getenv('EA_DB_PORT') ?: 3307).';dbname='.Config::DB_NAME.';charset=utf8mb4', Config::DB_USERNAME, Config::DB_PASSWORD,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false]);
$db->exec("SET time_zone='+08:00'; SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED");
function query($sql,$args=[]){global $db;$q=$db->prepare($sql);$q->execute($args);return $q;}
function one($sql,$args=[]){return query($sql,$args)->fetch(PDO::FETCH_ASSOC) ?: null;}
function rows($sql,$args=[]){return query($sql,$args)->fetchAll(PDO::FETCH_ASSOC);}
