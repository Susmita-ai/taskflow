#!/usr/bin/env python
"""
TaskFlow Quick Setup Script
Run once after installing dependencies:

    pip install django
    python setup.py

Then start the server:
    python manage.py runserver
"""
import os
import sys
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'taskflow.settings')
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)

def main():
    print("\n🚀  TaskFlow Setup\n" + "─" * 40)

    # 1. Run migrations
    print("📦  Running migrations…")
    from django.core.management import call_command
    call_command('migrate', verbosity=0)
    print("    ✓ Database ready")

    # 2. Setup Django
    django.setup()
    from django.contrib.auth.models import User
    from tasks.models import Task
    from datetime import date, timedelta

    # 3. Create demo user
    username = "student"
    password = "taskflow123"
    if not User.objects.filter(username=username).exists():
        user = User.objects.create_user(
            username=username,
            password=password,
            first_name='student',
        )
        print(f"    ✓ Demo user created: {username} / {password}")
    else:
        user = User.objects.get(username=username)
        print(f"    ✓ Demo user already exists: {username}")

    # 4. Create superuser if needed
    if not User.objects.filter(is_superuser=True).exists():
        User.objects.create_superuser('admin', 'admin@taskflow.com', 'admin123')
        print("    ✓ Admin created: admin / admin123")

    # 5. Seed sample tasks
    if not Task.objects.filter(user=user).exists():
        today = date.today()
        sample_tasks = [
            dict(title='Capstone Project: Tech Review',    desc='Review all tech stack components and document findings for the final presentation.', deadline=today+timedelta(days=3),  priority='high',   status='active',  tag='Capstone',    progress=65),
            dict(title='Client Proposal: Market Analysis', desc='Prepare a comprehensive market analysis report for the client proposal submission.',  deadline=today+timedelta(days=5),  priority='medium', status='active',  tag='Consulting',  progress=40),
            dict(title='Node.js: Advanced Microeconomics', desc='Cover chapters 7–10 on monetary policy and aggregate demand models.',                 deadline=today+timedelta(days=2),  priority='high',   status='active',  tag='Academics',   progress=30),
            dict(title='Firebase Hosting Setup',           desc='Configure Firebase hosting, deploy staging environment, verify DNS settings.',        deadline=today-timedelta(days=2),  priority='low',    status='done',    tag='Dev',         progress=100, done=True),
            dict(title='Globalcom Housing Planning',       desc='Research accommodation shortlists for next academic semester.',                        deadline=today+timedelta(days=18), priority='low',    status='pending', tag='Personal',    progress=20),
            dict(title='Review Django Models',             desc='Finalize ORM models, run migrations, validate admin panel configurations.',            deadline=today-timedelta(days=4),  priority='medium', status='done',    tag='Dev',         progress=100, done=True),
            dict(title='Review SQLite Schema',             desc='Audit SQLite schema and optimize indexes for query performance improvements.',          deadline=today+timedelta(days=6),  priority='medium', status='active',  tag='Dev',         progress=50),
        ]
        for t in sample_tasks:
            Task.objects.create(user=user, **t)
        print(f"    ✓ {len(sample_tasks)} sample tasks created")

    print("\n" + "─" * 40)
    print("✅  Setup complete!\n")
    print("  Start server:  python manage.py runserver")
    print("  Open browser:  http://127.0.0.1:8000")
    print("\n  Login credentials:")
    print(f"    Student:  student  /  taskflow123")
    print(f"    Admin:    admin    /  admin123")
    print("─" * 40 + "\n")

if __name__ == '__main__':
    main()
