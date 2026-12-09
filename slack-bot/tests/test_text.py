from text import (
    error_text,
    parse_sse_data,
    progress_line,
    question_lines,
    result_text,
    run_link,
    should_ignore,
    strip_mention,
    thread_id,
    to_mrkdwn,
    truncate,
    with_run_link,
)


def test_strip_mention():
    assert strip_mention("<@U123> check production") == "check production"
    assert strip_mention("  ") == ""


def test_thread_id_is_stable():
    assert thread_id("C0123", "1712.345") == "slack-c0123-1712-345"


def test_ignore_bot_and_edits():
    assert should_ignore({"bot_id": "B1", "text": "hi"})
    assert should_ignore({"subtype": "message_changed", "text": "hi"})
    assert not should_ignore({"text": "hi", "user": "U1"})


def test_parse_sse_and_progress():
    event = parse_sse_data('data: {"type": "tool_start", "data": {"name": "Bash"}}')
    assert event is not None
    assert progress_line(event) == "Running Bash…"
    assert parse_sse_data("not sse") is None


def test_result_error_and_question():
    assert result_text({"type": "result", "data": {"text": "done"}}) == "done"
    assert error_text({"type": "error", "data": {"message": "boom"}}) == "boom"
    lines = question_lines(
        {"type": "question", "data": {"questions": [{"question": "Which cluster?"}]}}
    )
    assert lines == ["Which cluster?"]


def test_run_link_and_truncate():
    assert run_link("https://opensre.example", "abc") == (
        "https://opensre.example/team/agent-runs/abc"
    )
    assert run_link("", "abc") is None
    linked = with_run_link("summary", "https://opensre.example", "abc")
    assert linked.endswith("<https://opensre.example/team/agent-runs/abc|View in OpenSRE>")
    assert truncate("x" * 20, limit=10).endswith("…")


def test_to_mrkdwn():
    assert to_mrkdwn("**Root cause:** pool exhausted") == "*Root cause:* pool exhausted"
    assert to_mrkdwn("__bold__ and *italic*") == "*bold* and _italic_"
    assert to_mrkdwn("## Timeline\n- 09:17 created\n* 10:10 fix") == "*Timeline*\n• 09:17 created\n• 10:10 fix"
    assert to_mrkdwn("see [PR #5](https://github.com/a/b/pull/5)") == "see <https://github.com/a/b/pull/5|PR #5>"
    assert to_mrkdwn("~~old~~ new") == "~old~ new"
    assert to_mrkdwn("keep `**raw**` and ```\n**x** = 2 * 3\n```") == "keep `**raw**` and ```\n**x** = 2 * 3\n```"
    assert to_mrkdwn("2 * 3 * 4 and a*b*c") == "2 * 3 * 4 and a*b*c"
    assert to_mrkdwn("<https://x.io|View in OpenSRE>") == "<https://x.io|View in OpenSRE>"
    assert to_mrkdwn("") == ""
