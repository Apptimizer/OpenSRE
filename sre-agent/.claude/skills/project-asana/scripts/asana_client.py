"""Read-only Asana REST client (GET only).

Environment:
    ASANA_ACCESS_TOKEN: personal access token (required)
    ASANA_WORKSPACE_GID: workspace gid (optional, defaults to the first workspace)
"""

import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

API = "https://app.asana.com/api/1.0"

TASK_FIELDS = (
    "name,notes,completed,completed_at,created_at,modified_at,due_on,permalink_url,"
    "assignee.name,projects.name,memberships.section.name,tags.name,"
    "custom_fields.name,custom_fields.display_value,parent.name"
)


def get(path: str, params: dict | None = None) -> Any:
    token = os.environ.get("ASANA_ACCESS_TOKEN")
    if not token:
        raise ValueError("ASANA_ACCESS_TOKEN environment variable required")
    url = f"{API}/{path.lstrip('/')}"
    if params:
        url += "?" + urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
    req = urllib.request.Request(
        url, headers={"Authorization": f"Bearer {token}", "Accept": "application/json"}
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8")).get("data")
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8") if e.fp else ""
        raise RuntimeError(f"Asana API error {e.code}: {body}") from e
    except urllib.error.URLError as e:
        raise RuntimeError(f"Asana connection error: {e.reason}") from e


def task_gid(ref: str) -> str:
    """Return the task gid from a gid or any Asana task URL."""
    ref = ref.strip()
    if ref.isdigit():
        return ref
    path = urllib.parse.urlparse(ref).path
    m = re.search(r"/task/(\d+)", path)  # new-style .../task/<gid>
    if m:
        return m.group(1)
    nums = re.findall(r"\d+", path)
    if len(nums) >= 2:  # old-style /0/<project>/<task>[/f]
        return nums[-1]
    raise ValueError(f"Not an Asana task gid or URL: {ref}")


def workspace_gid() -> str:
    gid = os.environ.get("ASANA_WORKSPACE_GID")
    if gid:
        return gid
    workspaces = get("workspaces", {"limit": 10}) or []
    if not workspaces:
        raise ValueError("Token has no Asana workspaces; set ASANA_WORKSPACE_GID")
    return workspaces[0]["gid"]


def get_task(gid: str) -> dict:
    return get(f"tasks/{gid}", {"opt_fields": TASK_FIELDS})


def get_comments(gid: str) -> list[dict]:
    stories = get(
        f"tasks/{gid}/stories",
        {"opt_fields": "type,resource_subtype,text,created_at,created_by.name", "limit": 100},
    ) or []
    return [s for s in stories if s.get("resource_subtype") == "comment_added"]


def get_subtasks(gid: str) -> list[dict]:
    return get(f"tasks/{gid}/subtasks", {"opt_fields": "name,completed", "limit": 100}) or []


def search_tasks(query: str, project: str | None, include_completed: bool, limit: int) -> list[dict]:
    ws = workspace_gid()
    fields = "name,completed,modified_at,permalink_url,assignee.name,projects.name"
    params = {"text": query, "opt_fields": fields, "limit": limit, "sort_by": "modified_at"}
    if project:
        params["projects.any"] = project
    if not include_completed:
        params["completed"] = "false"
    try:
        return get(f"workspaces/{ws}/tasks/search", params) or []
    except RuntimeError as e:
        if "402" not in str(e):  # search is a paid feature; free workspaces get 402
            raise
    return get(
        f"workspaces/{ws}/typeahead",
        {"resource_type": "task", "query": query, "count": min(limit, 100), "opt_fields": fields},
    ) or []


def list_projects() -> list[dict]:
    return get(
        "projects",
        {"workspace": workspace_gid(), "archived": "false", "opt_fields": "name,permalink_url", "limit": 100},
    ) or []
