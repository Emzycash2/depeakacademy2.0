<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';
logout_admin_session();
header('Location: login.php');
exit;

