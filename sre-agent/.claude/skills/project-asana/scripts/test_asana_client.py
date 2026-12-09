"""Offline checks for task URL parsing: python test_asana_client.py"""

from asana_client import task_gid

assert task_gid("1209876543210") == "1209876543210"
assert task_gid("https://app.asana.com/0/1201/1209876543210") == "1209876543210"
assert task_gid("https://app.asana.com/0/1201/1209876543210/f") == "1209876543210"
assert task_gid("https://app.asana.com/1/111/project/1201/task/1209876543210") == "1209876543210"
assert task_gid("https://app.asana.com/1/111/task/1209876543210?focus=true") == "1209876543210"
try:
    task_gid("not-a-task")
    raise AssertionError("expected ValueError")
except ValueError:
    pass
print("ok")
