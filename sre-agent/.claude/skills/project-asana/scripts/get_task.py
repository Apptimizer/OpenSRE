#!/usr/bin/env python3
"""Show an Asana task. Usage: python get_task.py <gid|url> [--include-comments] [--include-subtasks] [--json]"""

import argparse
import json
import sys

from asana_client import get_comments, get_subtasks, get_task, task_gid


def main():
    p = argparse.ArgumentParser(description="Get Asana task details")
    p.add_argument("task", help="Task gid or Asana task URL")
    p.add_argument("--include-comments", "-c", action="store_true")
    p.add_argument("--include-subtasks", "-s", action="store_true")
    p.add_argument("--json", action="store_true")
    a = p.parse_args()
    try:
        gid = task_gid(a.task)
        task = get_task(gid)
        comments = get_comments(gid) if a.include_comments else []
        subtasks = get_subtasks(gid) if a.include_subtasks else []
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)

    if a.json:
        print(json.dumps({"task": task, "comments": comments, "subtasks": subtasks}, indent=2))
        return

    print(f"Name: {task.get('name')}")
    print(f"GID: {task.get('gid')}  URL: {task.get('permalink_url')}")
    print(f"Completed: {task.get('completed')}  Due: {task.get('due_on') or '-'}")
    print(f"Assignee: {(task.get('assignee') or {}).get('name', '-')}")
    print(f"Projects: {', '.join(x['name'] for x in task.get('projects') or []) or '-'}")
    sections = [m['section']['name'] for m in task.get('memberships') or [] if m.get('section')]
    if sections:
        print(f"Section: {', '.join(sections)}")
    if task.get("tags"):
        print(f"Tags: {', '.join(t['name'] for t in task['tags'])}")
    if task.get("parent"):
        print(f"Parent: {task['parent'].get('name')} ({task['parent'].get('gid')})")
    print(f"Created: {task.get('created_at')}  Modified: {task.get('modified_at')}")
    for cf in task.get("custom_fields") or []:
        if cf.get("display_value"):
            print(f"  {cf['name']}: {cf['display_value']}")
    if task.get("notes"):
        print("\nDescription:\n" + "-" * 40 + "\n" + task["notes"])
    if a.include_subtasks:
        print(f"\nSubtasks ({len(subtasks)}):")
        for s in subtasks:
            print(f"  [{'x' if s.get('completed') else ' '}] {s.get('name')} ({s.get('gid')})")
    if a.include_comments:
        print(f"\nComments ({len(comments)}):")
        for c in comments:
            print(f"  [{c.get('created_at')}] {(c.get('created_by') or {}).get('name', '?')}: {c.get('text')}")


if __name__ == "__main__":
    main()
