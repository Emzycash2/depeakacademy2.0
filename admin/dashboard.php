<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';
require_admin_login();
require_once __DIR__ . '/render_page.php';
render_admin_html(__DIR__ . '/dashboard.html');

