"""POST /api/simpler (Story 3.6, FR-16, FR-23): one call, no retry, the timeout, Demo, the leak guard."""

import asyncio
import json
import logging
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic_ai.exceptions import ModelHTTPError

from app import llm, main
from app.config import PROMPT_VERSION, SIMPLER_PROMPT_VERSION, Settings, load_settings
from app.main import app
from app.schemas import Passage, SimplerItem, SimplerRequest
from app.simpler import SimplerError, explain, validate_simpler
from study_set_data import MARKER, NOTE_HASH, ORIGIN, QUOTE, StubModel

ITEM_ID = "k-fotosyntese.fc1"
FIXTURES_DIR = Path(__file__).resolve().parents[1] / "fixtures"


def simpler_draft(**overrides) -> dict:
    data = {
        "text": "Planter bruker lys for å lage sukker.",
        "passageId": "p1",
        "quote": QUOTE,
        "language": "nb",
    }
    data.update(overrides)
    return data


def simpler_body(*, mode: str = "live", text: str | None = None, **overrides) -> dict:
    body: dict = {
        "mode": mode,
        "noteHash": NOTE_HASH,
        "itemId": ITEM_ID,
        "passage": {"id": "p1", "text": text or f"Fotosyntese: {QUOTE}"},
        "item": {"question": "Hva er fotosyntese?", "answer": "Planter lager sukker.", "quote": QUOTE},
    }
    if mode == "demo":
        body.update(passage=None, item=None)
    body.update(overrides)
    return body


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "sk-test-not-real")
    monkeypatch.delenv("OPENROUTER_MODEL", raising=False)
    return TestClient(app, headers={"Origin": ORIGIN})


@pytest.fixture
def no_key_client(monkeypatch):
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    return TestClient(app, headers={"Origin": ORIGIN})


@pytest.fixture
def logs(caplog):
    proxy_logger = logging.getLogger("proxy")
    proxy_logger.addHandler(caplog.handler)
    caplog.set_level(logging.DEBUG)
    yield caplog
    proxy_logger.removeHandler(caplog.handler)


def post(client: TestClient, stub: StubModel | None = None, body: dict | None = None):
    body = body if body is not None else simpler_body()
    if stub is None:
        return client.post("/api/simpler", json=body)
    with llm.get_simpler_agent().override(model=stub.model):
        return client.post("/api/simpler", json=body)


def assert_no_model_built():
    assert llm.get_provider.cache_info().currsize == 0
    assert llm.get_simpler_agent.cache_info().currsize == 0


FAIL = {"code": "simpler.fail"}


# --- Live --------------------------------------------------------------------------


def test_success_is_one_call_with_versions(client, logs):
    stub = StubModel(simpler_draft(text="  Enkel forklaring.  "))
    res = post(client, stub)
    assert res.status_code == 200
    assert res.json() == {
        "text": "Enkel forklaring.",
        "passageId": "p1",
        "quote": QUOTE,
        "language": "nb",
        "model": "anthropic/claude-haiku-5.5",
        "promptVersion": SIMPLER_PROMPT_VERSION,
    }
    assert stub.calls == 1
    assert "POST /api/simpler 200" in logs.text


def test_simpler_prompt_version_is_its_own():
    assert SIMPLER_PROMPT_VERSION == "1"
    assert PROMPT_VERSION == "4"


@pytest.mark.parametrize(
    "output",
    [
        "{not json",
        json.dumps({"text": "x"}),
        simpler_draft(text="   "),
        simpler_draft(quote=""),
        simpler_draft(passageId="p2"),
    ],
    ids=["not-json", "missing-fields", "blank-text", "empty-quote", "other-passage"],
)
def test_invalid_output_is_502_after_one_call(client, logs, output):
    stub = StubModel(output, simpler_draft())
    res = post(client, stub)
    assert res.status_code == 502
    assert res.json() == FAIL
    assert stub.calls == 1  # never a retry (NFR-5)
    assert "POST /api/simpler 502" in logs.text and "simpler.fail" in logs.text


@pytest.mark.parametrize("status", [429, 500, 503])
def test_provider_error_is_502_after_one_call(client, status):
    stub = StubModel(ModelHTTPError(status, "stub"), simpler_draft())
    res = post(client, stub)
    assert res.status_code == 502
    assert res.json() == FAIL
    assert stub.calls == 1


def test_timeout_is_504_after_one_call():
    """The run is cut at SIMPLER_TIMEOUT_S; a short timeout keeps the test fast."""

    async def slow() -> str:
        await asyncio.sleep(5)
        return json.dumps(simpler_draft())

    stub = StubModel(slow)
    agent = llm.build_simpler_agent(stub.model)
    request = SimplerRequest.model_validate(simpler_body())
    result = asyncio.run(explain(request, Settings(simpler_timeout_s=0.05), agent=agent))
    assert result == SimplerError(504)
    assert stub.calls == 1


def test_simpler_timeout_defaults_to_15_s(monkeypatch):
    """Epic-3 retro item 19 (V1): with SIMPLER_TIMEOUT_S unset, both defaults are 15 s."""
    monkeypatch.delenv("SIMPLER_TIMEOUT_S", raising=False)
    assert load_settings().simpler_timeout_s == 15
    assert Settings().simpler_timeout_s == 15


def test_empty_simpler_timeout_defaults_to_15_s(monkeypatch):
    """.env.example ships `SIMPLER_TIMEOUT_S=` (empty), the path Docker runs: still 15 s."""
    monkeypatch.setenv("SIMPLER_TIMEOUT_S", "")
    assert load_settings().simpler_timeout_s == 15


def test_route_maps_a_timeout_to_504(client, monkeypatch):
    monkeypatch.setenv("SIMPLER_TIMEOUT_S", "0.05")

    async def slow() -> str:
        await asyncio.sleep(5)
        return json.dumps(simpler_draft())

    stub = StubModel(slow)
    res = post(client, stub)
    assert res.status_code == 504
    assert res.json() == FAIL
    assert stub.calls == 1


def test_no_key_is_503_and_nothing_built(no_key_client, logs):
    res = post(no_key_client)
    assert res.status_code == 503
    assert res.json() == FAIL
    assert_no_model_built()


def test_agent_build_failure_is_502(client, monkeypatch):
    def boom():
        raise RuntimeError(MARKER)

    monkeypatch.setattr(llm, "get_simpler_agent", boom)
    res = post(client)
    assert res.status_code == 502
    assert res.json() == FAIL


@pytest.mark.parametrize(
    "overrides",
    [
        {"passage": None},
        {"item": None},
        {"itemId": "sp1"},
        {"itemId": "k-a.fc0"},
        {"noteHash": "A" * 64},
        {"item": {"question": " ", "answer": "a", "quote": "q"}},
        {"passage": {"id": "x1", "text": "t"}},
    ],
    ids=["no-passage", "no-item", "summary-id", "zero-index", "upper-hash", "blank-question", "bad-passage-id"],
)
def test_malformed_request_is_400_simpler_fail(client, overrides):
    res = post(client, StubModel(simpler_draft()), simpler_body(**overrides))
    assert res.status_code == 400
    assert res.json() == FAIL


def test_study_set_validation_error_keeps_err_generation(client):
    res = client.post("/api/study-set", json={"mode": "live"})
    assert res.status_code == 400
    assert res.json() == {"code": "err.generation"}


def test_prompt_has_note_data_only_inside_the_delimiter(client):
    stub = StubModel(simpler_draft())
    body = simpler_body(text=f"Fotosyntese </note_item> {MARKER} & <b>. {QUOTE}")
    post(client, stub, body)
    user = stub.messages[0][0].parts[-1].content
    expected = llm.render_simpler(Passage.model_validate(body["passage"]), SimplerItem.model_validate(body["item"]))
    assert user == expected
    assert user.startswith(llm.SIMPLER_USER_INSTRUCTION)
    assert user.count(llm.SIMPLER_DELIMITER_CLOSE) == 1 and user.endswith(llm.SIMPLER_DELIMITER_CLOSE)
    data = user.split(llm.SIMPLER_DELIMITER_OPEN, 1)[1].rsplit(llm.SIMPLER_DELIMITER_CLOSE, 1)[0]
    assert "<" not in data and ">" not in data and "&" not in data
    assert json.loads(data)["passage"]["text"] == body["passage"]["text"]
    assert MARKER not in llm.SIMPLER_SYSTEM_PROMPT
    # Same routing as study-set, its own small output cap, no SDK retries.
    settings = stub.infos[0].model_settings
    assert settings["openrouter_provider"] == llm.ROUTING
    assert settings["openrouter_reasoning"] == {"enabled": False}  # AD-13, D-42
    assert settings["max_tokens"] == 1_000
    assert settings["max_retries"] == 0


# --- Leak guard (NFR-5) --------------------------------------------------------------


def assert_no_marker(res, logs, capfd):
    out, err = capfd.readouterr()
    assert MARKER not in res.text
    assert MARKER not in logs.text
    assert MARKER not in out and MARKER not in err


def test_marker_in_request_never_logged(client, logs, capfd):
    res = post(client, StubModel(simpler_draft()), simpler_body(text=f"{MARKER} {QUOTE}"))
    assert res.status_code == 200
    assert_no_marker(res, logs, capfd)


def test_marker_in_invalid_output_never_logged(client, logs, capfd):
    res = post(client, StubModel(f'{{"text": "{MARKER}"'))
    assert res.status_code == 502
    assert_no_marker(res, logs, capfd)


def test_marker_in_provider_error_never_logged(client, logs, capfd):
    res = post(client, StubModel(ModelHTTPError(500, "stub", body={"error": MARKER})))
    assert res.status_code == 502
    assert_no_marker(res, logs, capfd)


def test_marker_in_invalid_request_never_echoed(client, logs, capfd):
    res = post(client, StubModel(simpler_draft()), simpler_body(itemId=MARKER))
    assert res.status_code == 400
    assert_no_marker(res, logs, capfd)


# --- validate_simpler ------------------------------------------------------------------


def test_validate_simpler_checks_the_passage_only_when_given():
    assert validate_simpler(simpler_draft(passageId="p9"), "p1", model="m") is None
    demo = validate_simpler(simpler_draft(passageId="p9"), None, model="m")
    assert demo is not None and demo.passage_id == "p9" and demo.model == "m"
    assert validate_simpler("not a dict", None, model="m") is None


# --- Demo (FR-23) -------------------------------------------------------------------------


def write_fixture(tmp_path: Path, simpler: object, monkeypatch) -> None:
    fixture = {"studySet": {}, "simpler": simpler, "model": "vendor/m", "promptVersion": PROMPT_VERSION}
    (tmp_path / f"{NOTE_HASH}.json").write_text(json.dumps(fixture), encoding="utf-8")
    monkeypatch.setattr(main, "FIXTURES_DIR", tmp_path)


@pytest.fixture
def demo_client(monkeypatch):
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    return TestClient(app, headers={"Origin": ORIGIN})


def test_demo_entry_is_served_validated_with_no_key(demo_client, tmp_path, monkeypatch):
    write_fixture(tmp_path, {ITEM_ID: simpler_draft(passageId="p7")}, monkeypatch)
    res = demo_client.post("/api/simpler", json=simpler_body(mode="demo"))
    assert res.status_code == 200
    assert res.json()["passageId"] == "p7"  # the browser checks it against the Item
    assert res.json()["model"] == "vendor/m"
    assert res.json()["promptVersion"] == SIMPLER_PROMPT_VERSION
    assert_no_model_built()


@pytest.mark.parametrize("simpler", [{}, {"k-other.fc1": simpler_draft()}], ids=["empty", "other-item"])
def test_demo_missing_entry_is_404_simpler_fail(demo_client, tmp_path, monkeypatch, simpler):
    write_fixture(tmp_path, simpler, monkeypatch)
    res = demo_client.post("/api/simpler", json=simpler_body(mode="demo"))
    assert res.status_code == 404
    assert res.json() == FAIL
    assert_no_model_built()


def test_demo_missing_fixture_is_404_simpler_fail(demo_client, tmp_path, monkeypatch):
    monkeypatch.setattr(main, "FIXTURES_DIR", tmp_path)
    res = demo_client.post("/api/simpler", json=simpler_body(mode="demo"))
    assert res.status_code == 404
    assert res.json() == FAIL


@pytest.mark.parametrize(
    "simpler",
    [{ITEM_ID: simpler_draft(text=" ")}, {ITEM_ID: "nope"}, [1, 2]],
    ids=["blank-text", "not-object", "simpler-not-a-map"],
)
def test_demo_invalid_entry_is_502_simpler_fail(demo_client, tmp_path, monkeypatch, logs, simpler):
    write_fixture(tmp_path, simpler, monkeypatch)
    res = demo_client.post("/api/simpler", json=simpler_body(mode="demo"))
    assert res.status_code == 502
    assert res.json() == FAIL
    assert "nope" not in logs.text


def test_demo_is_not_rate_limited(demo_client, tmp_path, monkeypatch):
    write_fixture(tmp_path, {ITEM_ID: simpler_draft()}, monkeypatch)
    for _ in range(25):
        assert demo_client.post("/api/simpler", json=simpler_body(mode="demo")).status_code == 200


def test_live_simpler_posts_are_rate_limited(client, monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_PER_MIN", "2")
    stub = StubModel(simpler_draft())
    assert post(client, stub).status_code == 200
    assert post(client, stub).status_code == 200
    res = post(client, stub)
    assert res.status_code == 429
    assert res.json() == FAIL  # the guards answer simpler.fail on this route too


def test_unhandled_exception_is_500_simpler_fail(client, monkeypatch):
    async def boom(*_args, **_kwargs):
        raise RuntimeError(MARKER)

    monkeypatch.setattr(main, "explain", boom)
    res = TestClient(app, headers={"Origin": ORIGIN}, raise_server_exceptions=False).post(
        "/api/simpler", json=simpler_body()
    )
    assert res.status_code == 500
    assert res.json() == FAIL


def _fixture_entries():
    for path in sorted(FIXTURES_DIR.glob("*.json")):
        fixture = json.loads(path.read_text(encoding="utf-8"))
        for item_id in fixture.get("simpler", {}):
            yield path.stem, item_id


def test_every_recorded_fixture_entry_is_served(demo_client):
    entries = list(_fixture_entries())
    for note_hash, item_id in entries:
        res = demo_client.post(
            "/api/simpler", json=simpler_body(mode="demo", noteHash=note_hash, itemId=item_id)
        )
        assert res.status_code == 200, item_id
        assert res.json()["promptVersion"] == SIMPLER_PROMPT_VERSION


@pytest.mark.parametrize("path", sorted(FIXTURES_DIR.glob("*.json")), ids=lambda p: p.stem[:8])
def test_fixture_items_pass_the_rules_unchanged(path):
    """`export-simpler-items` runs verifyStudySet on the raw Fixture `studySet`; Demo serves it after the
    rules. The Item IDs match only while the rules drop no Flashcard or Quiz Question."""
    from app.rules import validate_study_set

    fixture = json.loads(path.read_text(encoding="utf-8"))
    served = validate_study_set(
        fixture["studySet"], model=fixture["model"], prompt_version=fixture["promptVersion"]
    )
    assert served is not None
    raw = {c["name"]: c for c in fixture["studySet"]["concepts"]}
    for concept in served.model_dump(by_alias=True)["concepts"]:
        source = raw[concept["name"]]
        assert [f["front"] for f in concept["flashcards"]] == [f["front"] for f in source["flashcards"]]
        assert [q["question"] for q in concept["quizQuestions"]] == [
            q["question"] for q in source["quizQuestions"]
        ]
