from django.urls import path
from . import views

urlpatterns = [
    # Auth
    path('',          views.login_view,    name='login'),
    path('login/',    views.login_view,    name='login'),
    path('register/', views.register_view, name='register'),
    path('logout/',   views.logout_view,   name='logout'),

    # Dashboard
    path('dashboard/', views.dashboard, name='dashboard'),

    # Task API
    path('api/tasks/',                  views.task_list_api, name='task_list_api'),
    path('api/tasks/create/',           views.task_create,   name='task_create'),
    path('api/tasks/<int:pk>/update/',  views.task_update,   name='task_update'),
    path('api/tasks/<int:pk>/delete/',  views.task_delete,   name='task_delete'),
    path('api/tasks/<int:pk>/toggle/',  views.task_toggle,   name='task_toggle'),
]
