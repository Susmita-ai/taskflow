from django.db import models
from django.contrib.auth.models import User


class Task(models.Model):
    PRIORITY_CHOICES = [
        ('high',   'High'),
        ('medium', 'Medium'),
        ('low',    'Low'),
    ]
    STATUS_CHOICES = [
        ('active',  'Active'),
        ('pending', 'Pending'),
        ('done',    'Done'),
    ]

    user      = models.ForeignKey(User, on_delete=models.CASCADE, related_name='tasks')
    title     = models.CharField(max_length=255)
    desc      = models.TextField(blank=True, default='')
    deadline  = models.DateField(null=True, blank=True)
    priority  = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default='medium')
    status    = models.CharField(max_length=10, choices=STATUS_CHOICES,   default='active')
    tag       = models.CharField(max_length=80, blank=True, default='')
    resource  = models.URLField(blank=True, default='')
    progress  = models.PositiveIntegerField(default=0)
    done      = models.BooleanField(default=False)
    created   = models.DateTimeField(auto_now_add=True)
    updated   = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created']

    def __str__(self):
        return f"[{self.priority.upper()}] {self.title}"
