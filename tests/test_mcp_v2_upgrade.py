# -*- coding: utf-8 -*-
"""
tests/test_mcp_v2_upgrade.py — Python MCP 2.0 (v2.2.0) Regression Test Suite
"""

import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT_DIR / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from veriscope_mcp.server import SERVER_VERSION, VeriScopeMCPServer, compute_document_sha256


class TestMCPV2Upgrade(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = VeriScopeMCPServer()

    def test_01_ten_tools_and_annotations(self):
        self.assertEqual(SERVER_VERSION, "3.0.2")
        # default surface == frontdoor (3 tools), same as the Remote MCP endpoint
        default_tools = self.server.list_tools()
        self.assertEqual(len(default_tools), 3)
        self.assertEqual(
            sorted(t["name"] for t in default_tools),
            ["veriscope_compile_doc", "veriscope_research", "veriscope_verify_citation"],
        )
        tools = self.server.list_tools("full")
        self.assertEqual(len(tools), 10)
        self.assertNotIn("veriscope_compare_fidelity", [t["name"] for t in tools])
        self.assertNotIn("veriscope_audit_premises", [t["name"] for t in tools])
        for t in tools:
            self.assertIn("annotations", t)
            self.assertNotIn("64-bit SHA-256", t["description"])

    def test_02_resources_and_prompts(self):
        self.assertEqual(len(self.server.list_resources()), 3)
        self.assertEqual(len(self.server.list_resource_templates()), 2)
        charter = json.loads(self.server.read_resource("veriscope://charter/seven-axes")["text"])
        self.assertEqual(charter["charter_version"], "v1.2")
        self.assertEqual(len(charter["axes"]), 7)
        replay = json.loads(self.server.read_resource("veriscope://replay/vsk_sess_showcase_001_algorithmic_cage")["text"])
        self.assertTrue(replay["chain_integrity_verified"])
        self.assertIsNone(self.server.read_resource("veriscope://entry/NONEXISTENT"))
        self.assertEqual(len(self.server.list_prompts()), 3)
        pr = self.server.get_prompt("meso_dialectic_audit", {"proposition": "AI Governance"})
        self.assertIn("veriscope_compile_grounded_doc", pr["messages"][0]["content"]["text"])

    def test_03_epistemic_compiler_and_guards(self):
        res = self.server.call_tool("veriscope_compile_grounded_doc", {
            "draft_text": "Weber [[VS:VS-SOC-001]] and fake [[VS:FAKE-999]].",
            "citation_style": "markdown",
            "session_id": "vsk_sess_showcase_001_algorithmic_cage",
        })
        self.assertEqual(res["valid_entries_count"], 1)
        self.assertEqual(res["rejected_entries_count"], 1)
        self.assertIn("[1](VS-SOC-001)", res["compiled_document"])
        self.assertIn("[UNVERIFIED_HANDLE_BLOCKED: FAKE-999]", res["compiled_document"])
        body_part = res["compiled_document"].split("\n\n---\n[VeriScope Cognitive SSL v2 Attestation]", 1)[0]
        self.assertEqual(compute_document_sha256(body_part), res["cognitive_ssl_v2"]["doc_sha256"])

        over_res = self.server.call_tool("veriscope_compile_grounded_doc", {"entry_ids": [f"VS-FAKE-{i}" for i in range(51)]})
        self.assertEqual(over_res.get("error_code"), "BATCH_LIMIT_EXCEEDED")

        auth_err = self.server.call_tool("veriscope_discover_concepts", {"query": "Weber", "api_key": "sk-leak"})
        self.assertEqual(auth_err.get("error_code"), "SECURITY_AUTH_IN_ARGS_FORBIDDEN")

        hot_err = self.server.call_tool("veriscope_refract_prism", {"text": "test", "mode": "hot_llm"})
        self.assertEqual(hot_err.get("error_code"), "AUTH_REQUIRED_FOR_PAID_OR_ONLINE_MODE")

        # v2.3.0 Concept Fidelity Comparator + Humanities Audit.lean (OWRV)
        fid = self.server.compare_fidelity(
            draft_text="Weber [[VS:VS-SOC-001]] with 宇宙能量 and 灵性觉醒."
        )
        self.assertEqual(fid["overall_status"], "DISTORTED_DRIFT")
        aud = self.server.audit_premises(
            draft_text="Weber [[VS:VS-SOC-001]] and Habermas (2024) and [[EXT:Smith, 2023]] and fake [[VS:FAKE-999]]. Failure boundary noted."
        )
        self.assertEqual(aud["owrv_summary"]["verified_in_canon_count"], 1)
        self.assertEqual(aud["owrv_summary"]["external_unattested_count"], 2)
        self.assertEqual(aud["owrv_summary"]["hard_veto_count"], 1)
        self.assertIsInstance(aud["premise_dependency_manifest"]["premise_nodes"][0]["scholars_list"], list)
        self.assertIn("owrv_summary", res)
        self.assertIn("premise_dependency_manifest", res)

    def test_04_stdio_cli_mcp_v2(self):
        proc = subprocess.Popen(
            [sys.executable, "-m", "veriscope_mcp.cli"],
            cwd=str(SRC_DIR),
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
        )
        try:
            proc.stdin.write(json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}}) + "\n")
            proc.stdin.write(json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n")
            proc.stdin.write(json.dumps({"jsonrpc": "2.0", "id": 2, "method": "resources/read", "params": {"uri": "veriscope://entry/NONE"}}) + "\n")
            proc.stdin.write(json.dumps({"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "veriscope_epistemic_mri", "arguments": {"text": "亚当·斯密在《国富论》中论证分工。"}}}) + "\n")
            proc.stdin.flush()

            r1 = json.loads(proc.stdout.readline())
            self.assertEqual(r1["result"]["serverInfo"]["version"], "3.0.2")
            self.assertIn("resources", r1["result"]["capabilities"])
            r2 = json.loads(proc.stdout.readline())
            self.assertEqual(r2["error"]["code"], -32002)
            r3 = json.loads(proc.stdout.readline())
            self.assertIn("structuredContent", r3["result"])
        finally:
            proc.stdin.close()
            proc.terminate()
            proc.wait()


if __name__ == "__main__":
    unittest.main()
