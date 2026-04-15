import json
from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_POST, require_http_methods
from django.http import JsonResponse
from django.middleware.csrf import get_token
from .models import Task


# ─────────────────────────────────────────────
#  AUTH
# ─────────────────────────────────────────────

def login_view(request):
    if request.user.is_authenticated:
        return redirect('dashboard')

    error = ''
    if request.method == 'POST':
        username = request.POST.get('username', '').strip()
        password = request.POST.get('password', '').strip()
        user = authenticate(request, username=username, password=password)
        if user:
            login(request, user)
            return redirect('dashboard')
        error = 'Invalid username or password.'

    return render(request, 'login.html', {'error': error})


def register_view(request):
    if request.user.is_authenticated:
        return redirect('dashboard')

    error = ''
    if request.method == 'POST':
        username  = request.POST.get('username', '').strip()
        password  = request.POST.get('password', '').strip()
        password2 = request.POST.get('password2', '').strip()
        role      = request.POST.get('role', 'student')

        if password != password2:
            error = 'Passwords do not match.'
        elif User.objects.filter(username=username).exists():
            error = 'Username already taken.'
        else:
            user = User.objects.create_user(username=username, password=password)
            user.first_name = role   # store role in first_name for simplicity
            user.save()
            login(request, user)
            return redirect('dashboard')

    return render(request, 'signup.html', {'error': error})


def logout_view(request):
    logout(request)
    return redirect('login')


# ─────────────────────────────────────────────
#  DASHBOARD
# ─────────────────────────────────────────────

@login_required
def dashboard(request):
    tasks = Task.objects.filter(user=request.user)

    context = {
        'tasks':    tasks,
        'total':    tasks.count(),
        'done_c':   tasks.filter(done=True).count(),
        'active_c': tasks.filter(status='active').count(),
        'high_c':   tasks.filter(priority='high', done=False).count(),
        'pending_c':tasks.filter(status='pending').count(),
        'role':     request.user.first_name or 'student',
        'csrf':     get_token(request),
    }
    return render(request, 'dashboard.html', context)


# ─────────────────────────────────────────────
#  TASK API  (JSON)
# ─────────────────────────────────────────────

def _task_to_dict(t):
    return {
        'id':       t.id,
        'title':    t.title,
        'desc':     t.desc,
        'deadline': t.deadline.strftime('%Y-%m-%d') if t.deadline else '',
        'priority': t.priority,
        'status':   t.status,
        'tag':      t.tag,
        'resource': t.resource,
        'prog':     t.progress,
        'done':     t.done,
    }


@login_required
@require_POST
def task_create(request):
    try:
        data  = json.loads(request.body)
        deadline = data.get('deadline') or None
        task = Task.objects.create(
            user     = request.user,
            title    = data.get('title', '').strip(),
            desc     = data.get('desc', ''),
            deadline = deadline,
            priority = data.get('priority', 'medium'),
            status   = data.get('status', 'active'),
            tag      = data.get('tag', ''),
            resource = data.get('resource', ''),
            progress = int(data.get('progress', 0)),
            done     = data.get('status') == 'done',
        )
        return JsonResponse({'ok': True, 'task': _task_to_dict(task)})
    except Exception as e:
        return JsonResponse({'ok': False, 'error': str(e)}, status=400)


@login_required
@require_POST
def task_update(request, pk):
    try:
        task = get_object_or_404(Task, pk=pk, user=request.user)
        data = json.loads(request.body)
        task.title    = data.get('title', task.title).strip()
        task.desc     = data.get('desc',     task.desc)
        task.deadline = data.get('deadline') or None
        task.priority = data.get('priority', task.priority)
        task.status   = data.get('status',   task.status)
        task.tag      = data.get('tag',      task.tag)
        task.resource = data.get('resource', task.resource)
        task.progress = int(data.get('progress', task.progress))
        task.done     = task.status == 'done'
        task.save()
        return JsonResponse({'ok': True, 'task': _task_to_dict(task)})
    except Exception as e:
        return JsonResponse({'ok': False, 'error': str(e)}, status=400)


@login_required
@require_POST
def task_delete(request, pk):
    try:
        task = get_object_or_404(Task, pk=pk, user=request.user)
        task.delete()
        return JsonResponse({'ok': True})
    except Exception as e:
        return JsonResponse({'ok': False, 'error': str(e)}, status=400)


@login_required
@require_POST
def task_toggle(request, pk):
    try:
        task = get_object_or_404(Task, pk=pk, user=request.user)
        task.done     = not task.done
        task.status   = 'done' if task.done else 'active'
        task.progress = 100 if task.done else task.progress
        task.save()
        return JsonResponse({'ok': True, 'task': _task_to_dict(task)})
    except Exception as e:
        return JsonResponse({'ok': False, 'error': str(e)}, status=400)


@login_required
def task_list_api(request):
    """Return all tasks for current user as JSON (for JS re-render)."""
    tasks = Task.objects.filter(user=request.user)
    return JsonResponse({'ok': True, 'tasks': [_task_to_dict(t) for t in tasks]})
