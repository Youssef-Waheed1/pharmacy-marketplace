from typing import Any

from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.core.errors import AppError
from app.main import create_app


def assert_error_shape(body: dict[str, Any]) -> None:
    assert set(body.keys()) == {"error"}
    error = body["error"]
    assert {"code", "message", "details"} <= set(error.keys())
    assert isinstance(error["code"], str) and error["code"]
    assert isinstance(error["message"], str) and error["message"]
    assert isinstance(error["details"], list)


def test_unknown_route_uses_error_format(client: TestClient) -> None:
    response = client.get("/does-not-exist")

    assert response.status_code == 404
    body = response.json()
    assert_error_shape(body)
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["error"]["message"] == "Not found"
    assert body["error"]["details"] == []


def test_validation_error_uses_error_format_and_hides_input() -> None:
    app = create_app()

    class Item(BaseModel):
        quantity: int

    @app.post("/_test/items")
    def create_item(item: Item) -> dict[str, int]:
        return {"quantity": item.quantity}

    with TestClient(app) as client:
        response = client.post("/_test/items", json={"quantity": "secret-value"})

    assert response.status_code == 422
    body = response.json()
    assert_error_shape(body)
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert body["error"]["message"] == "Invalid request data"
    assert body["error"]["details"] == [
        {
            "field": "body.quantity",
            "message": "Input should be a valid integer, unable to parse string as an integer",
            "type": "int_parsing",
        }
    ]
    assert "secret-value" not in response.text
    assert "Traceback" not in response.text


def test_missing_body_field_is_a_validation_error() -> None:
    app = create_app()

    class Item(BaseModel):
        quantity: int

    @app.post("/_test/items")
    def create_item(item: Item) -> dict[str, int]:
        return {"quantity": item.quantity}

    with TestClient(app) as client:
        response = client.post("/_test/items", json={})

    assert response.status_code == 422
    body = response.json()
    assert_error_shape(body)
    assert body["error"]["details"][0]["field"] == "body.quantity"
    assert body["error"]["details"][0]["type"] == "missing"


def test_app_error_uses_error_format() -> None:
    app = create_app()

    @app.get("/_test/forbidden")
    def forbidden() -> None:
        raise AppError(code="DEMO_FORBIDDEN", message="You cannot do this", status_code=403)

    with TestClient(app) as client:
        response = client.get("/_test/forbidden")

    assert response.status_code == 403
    body = response.json()
    assert_error_shape(body)
    assert body["error"] == {
        "code": "DEMO_FORBIDDEN",
        "message": "You cannot do this",
        "details": [],
    }


def test_internal_error_hides_details_and_traceback() -> None:
    app = create_app()

    @app.get("/_test/boom")
    def boom() -> None:
        raise RuntimeError("secret internal detail")

    with TestClient(app, raise_server_exceptions=False) as client:
        response = client.get("/_test/boom")

    assert response.status_code == 500
    body = response.json()
    assert_error_shape(body)
    assert body["error"] == {
        "code": "INTERNAL_ERROR",
        "message": "An unexpected error occurred",
        "details": [],
    }
    assert "secret internal detail" not in response.text
    assert "Traceback" not in response.text
