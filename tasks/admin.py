from django.contrib import admin
from .models import Task

@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display  = ['title', 'user', 'priority', 'status', 'deadline', 'done', 'created']
    list_filter   = ['priority', 'status', 'done', 'user']
    search_fields = ['title', 'desc', 'tag']
    ordering      = ['-created']
