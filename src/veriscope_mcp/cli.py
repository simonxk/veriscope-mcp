"""CLI Entrypoint for VeriScope MCP 2.0 Server (stdio JSON-RPC 2.0 transport)."""

import os
import sys
import json
from .server import VeriScopeMCPServer, SERVER_INSTRUCTIONS, SERVER_VERSION


def _error_resp(req_id, code: int, message: str):
    return {
        "jsonrpc": "2.0",
        "id": req_id,
        "error": {"code": code, "message": message},
    }


def main():
    for stream in (sys.stdin, sys.stdout):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8")
            except Exception:
                pass

    # Default surface = Frontdoor (3 tools), identical to the Remote MCP endpoint
    # (https://veriscope.cc/mcp). The advanced 10-tool full-surface matrix is opt-in:
    # `--full` / VERISCOPE_MCP_SURFACE=full locally, `?surface=full` remotely.
    surface = "full" if ("--full" in sys.argv or os.environ.get("VERISCOPE_MCP_SURFACE", "").strip().lower() == "full") else "frontdoor"

    if "--list-tools" in sys.argv:
        server = VeriScopeMCPServer()
        print(json.dumps(server.list_tools(surface=surface), indent=2, ensure_ascii=False))
        return

    server = VeriScopeMCPServer()

    # Process JSON-RPC 2.0 lines from stdin
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
        except Exception as e:
            sys.stdout.write(json.dumps(_error_resp(None, -32700, f"Parse error: {e}")) + "\n")
            sys.stdout.flush()
            continue

        if not isinstance(req, dict) or req.get("jsonrpc") != "2.0":
            sys.stdout.write(
                json.dumps(_error_resp(req.get("id") if isinstance(req, dict) else None, -32600, "Invalid Request")) + "\n"
            )
            sys.stdout.flush()
            continue

        method = req.get("method")
        # JSON-RPC 2.0 notifications (no id, or notifications/initialized) must stay silent
        if "id" not in req or method == "notifications/initialized":
            continue

        req_id = req.get("id")
        params = req.get("params") or {}

        if method == "initialize":
            res = {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "protocolVersion": "2024-11-05",
                    "instructions": SERVER_INSTRUCTIONS,
                    "capabilities": {
                        "tools": {"listChanged": False},
                        "resources": {"subscribe": False, "listChanged": False},
                        "prompts": {"listChanged": False},
                    },
                    "serverInfo": {
                        "name": "veriscope",
                        "version": SERVER_VERSION,
                    },
                },
            }
        elif method == "ping":
            res = {"jsonrpc": "2.0", "id": req_id, "result": {}}
        elif method == "tools/list":
            req_surface = str(params.get("surface") or surface).strip().lower()
            res = {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"tools": server.list_tools(surface=req_surface)},
            }
        elif method == "resources/list":
            res = {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"resources": server.list_resources()},
            }
        elif method == "resources/templates/list":
            res = {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"resourceTemplates": server.list_resource_templates()},
            }
        elif method == "resources/read":
            uri = params.get("uri")
            if not uri:
                res = _error_resp(req_id, -32602, "Invalid params: 'uri' is required in resources/read")
            else:
                item = server.read_resource(str(uri))
                if item is None:
                    res = _error_resp(req_id, -32002, f"Resource not found: '{uri}'")
                else:
                    res = {"jsonrpc": "2.0", "id": req_id, "result": {"contents": [item]}}
        elif method == "prompts/list":
            res = {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"prompts": server.list_prompts()},
            }
        elif method == "prompts/get":
            pname = params.get("name")
            pargs = params.get("arguments") or {}
            if not pname:
                res = _error_resp(req_id, -32602, "Invalid params: 'name' is required in prompts/get")
            else:
                prompt_res = server.get_prompt(str(pname), pargs)
                if prompt_res is None:
                    res = _error_resp(req_id, -32602, f"Invalid params: prompt '{pname}' not found or missing arguments")
                else:
                    res = {"jsonrpc": "2.0", "id": req_id, "result": prompt_res}
        elif method == "tools/call":
            tool_name = params.get("name")
            tool_args = params.get("arguments") or {}
            if not tool_name:
                res = _error_resp(req_id, -32602, "Invalid params: 'name' is required in tools/call")
            else:
                call_res = server.call_tool(tool_name, tool_args)
                is_err = isinstance(call_res, dict) and (call_res.get("status") == "error" or "error" in call_res)
                rpc_result = {
                    "content": [
                        {
                            "type": "text",
                            "text": json.dumps(call_res, ensure_ascii=False, indent=2),
                        }
                    ],
                    "isError": is_err,
                }
                if isinstance(call_res, dict):
                    rpc_result["structuredContent"] = call_res
                res = {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": rpc_result,
                }
        else:
            res = _error_resp(req_id, -32601, f"Method not found: {method}")

        sys.stdout.write(json.dumps(res, ensure_ascii=False) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()
