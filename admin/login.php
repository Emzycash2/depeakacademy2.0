<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/db.php';

if (is_admin_logged_in()) {
    header('Location: dashboard.php');
    exit;
}

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $username = trim((string)($_POST['username'] ?? ''));
    $password = (string)($_POST['password'] ?? '');

    if ($username === '' || $password === '') {
        $error = 'Username and password are required.';
    } else {
        try {
            $pdo = admin_db();
            $stmt = $pdo->prepare(
                'SELECT id, username, password_hash FROM admins WHERE username = :username LIMIT 1'
            );
            $stmt->execute(['username' => $username]);
            $admin = $stmt->fetch();

            if ($admin && password_verify($password, (string)$admin['password_hash'])) {
                login_admin_session($admin);
                header('Location: dashboard.php');
                exit;
            }

            $error = 'Invalid username or password.';
        } catch (Throwable $e) {
            $error = 'Unable to log in right now. Please check database settings.';
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Admin Login | Depeak Academy</title>
    <link rel="stylesheet" href="admin.css">
    <style>
        body { min-height: 100vh; display: grid; place-items: center; background: #f3f4f6; margin: 0; }
        .login-card { width: min(420px, 92vw); background: #fff; border-radius: 14px; padding: 24px; box-shadow: 0 14px 28px rgba(0,0,0,.08); }
        .login-card h1 { margin: 0 0 8px; font-size: 1.5rem; }
        .login-card p { margin: 0 0 18px; color: #6b7280; }
        .login-card .form-group { margin-bottom: 14px; }
        .login-card .btn { width: 100%; }
        .error-msg { margin-bottom: 12px; color: #b91c1c; font-size: .95rem; }
    </style>
</head>
<body>
    <div class="login-card">
        <h1>Admin Login</h1>
        <p>Sign in to access the admin dashboard.</p>

        <?php if ($error !== ''): ?>
            <div class="error-msg"><?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?></div>
        <?php endif; ?>

        <form method="post" action="login.php" autocomplete="off">
            <div class="form-group">
                <label for="username">Username</label>
                <input class="form-control" id="username" name="username" type="text" required>
            </div>
            <div class="form-group">
                <label for="password">Password</label>
                <input class="form-control" id="password" name="password" type="password" required>
            </div>
            <button class="btn btn-primary" type="submit">Log In</button>
        </form>
    </div>
</body>
</html>

