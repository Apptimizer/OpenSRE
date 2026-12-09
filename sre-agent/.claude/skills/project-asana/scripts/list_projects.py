#!/usr/bin/env python3
"""List Asana projects in the workspace. Usage: python list_projects.py [--json]"""

import json
import sys

from asana_client import list_projects

try:
    projects = list_projects()
except Exception as e:
    print(f"Error: {e}", file=sys.stderr)
    sys.exit(1)
if "--json" in sys.argv:
    print(json.dumps(projects, indent=2))
else:
    for pr in projects:
        print(f"{pr.get('name')}  gid={pr.get('gid')}  {pr.get('permalink_url', '')}")
