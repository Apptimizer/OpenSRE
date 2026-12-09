#!/usr/bin/env python3
"""Search Asana tasks. Usage: python search_tasks.py --query TEXT [--project GID] [--include-completed] [--limit N] [--json]"""

import argparse
import json
import sys

from asana_client import search_tasks


def main():
    p = argparse.ArgumentParser(description="Search Asana tasks")
    p.add_argument("--query", "-q", required=True)
    p.add_argument("--project", help="Limit to a project gid")
    p.add_argument("--include-completed", action="store_true")
    p.add_argument("--limit", type=int, default=25)
    p.add_argument("--json", action="store_true")
    a = p.parse_args()
    try:
        tasks = search_tasks(a.query, a.project, a.include_completed, min(a.limit, 100))
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)
    if a.json:
        print(json.dumps(tasks, indent=2))
        return
    if not tasks:
        print("No tasks found.")
    for t in tasks:
        done = "x" if t.get("completed") else " "
        who = (t.get("assignee") or {}).get("name", "-")
        print(f"[{done}] {t.get('name')}  gid={t.get('gid')}  assignee={who}  {t.get('permalink_url', '')}")


if __name__ == "__main__":
    main()
