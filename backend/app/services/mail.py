import smtplib
from email.message import EmailMessage

from ..config import settings


def smtp_ready() -> bool:
    return bool(settings.smtp_host and settings.smtp_from_email)


def send_password_reset_email(email: str, reset_url: str) -> None:
    message = EmailMessage()
    message["Subject"] = "LinguaHub 密码重置"
    message["From"] = settings.smtp_from_email
    message["To"] = email
    message.set_content(
        "我们收到了重置 LinguaHub 密码的请求。请在 30 分钟内打开以下链接设置新密码：\n\n"
        f"{reset_url}\n\n如果这不是你的操作，请忽略此邮件。"
    )
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
        if settings.smtp_use_tls:
            server.starttls()
        if settings.smtp_username:
            server.login(settings.smtp_username, settings.smtp_password)
        server.send_message(message)
