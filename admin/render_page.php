<?php
declare(strict_types=1);

function render_admin_html(string $htmlFile): void
{
    if (!is_file($htmlFile)) {
        http_response_code(404);
        echo 'Page not found.';
        return;
    }

    $html = (string)file_get_contents($htmlFile);
    $replacements = [
        'href="admin.html"' => 'href="admin.php"',
        'href="students.html"' => 'href="students.php"',
        'href="student.html"' => 'href="student.php"',
        'href="dashboard.html"' => 'href="dashboard.php"',
        'href="settings.html"' => 'href="settings.php"',
    ];

    echo strtr($html, $replacements);
}

