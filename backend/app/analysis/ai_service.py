import json
import os
import urllib.error
import urllib.request
from typing import Any, Dict, List


class AIRecommendationService:
    """
    11.7 — Backend-only AI provider abstraction with structured prompts,
    schema validation, timeout protection, and deterministic fallback.
    """

    def __init__(self) -> None:
        self.provider = os.getenv("CLOUDLAB_AI_PROVIDER", "deterministic").strip().lower()
        self.api_key = os.getenv("CLOUDLAB_AI_API_KEY", "").strip()
        self.model = os.getenv("CLOUDLAB_AI_MODEL", "gpt-4o-mini").strip()
        self.base_url = os.getenv("CLOUDLAB_AI_BASE_URL", "https://api.openai.com/v1").strip().rstrip("/")
        self.timeout_sec = float(os.getenv("CLOUDLAB_AI_TIMEOUT_SEC", "8.0"))

    def generate_recommendations(
        self,
        *,
        design_name: str,
        topology: Dict[str, Any],
        simulation: Dict[str, Any],
        findings: List[Dict[str, Any]],
        cost_estimate: Dict[str, Any],
        include_ai: bool = True,
    ) -> Dict[str, Any]:
        if not include_ai or not self.api_key or self.provider in {"", "deterministic", "none"}:
            return self._deterministic_fallback(
                design_name=design_name,
                topology=topology,
                simulation=simulation,
                findings=findings,
                cost_estimate=cost_estimate,
                reason="External AI provider not configured; using deterministic intelligence engine.",
            )

        try:
            prompt = self._build_structured_prompt(
                design_name=design_name,
                topology=topology,
                simulation=simulation,
                findings=findings,
                cost_estimate=cost_estimate,
            )
            raw_text = self._call_openai_compatible(prompt)
            parsed = self._validate_ai_payload(raw_text)
            return {
                "mode": "ai_enhanced",
                "provider": self.provider,
                "model": self.model,
                "fallback_used": False,
                "fallback_reason": None,
                **parsed,
            }
        except Exception as err:
            return self._deterministic_fallback(
                design_name=design_name,
                topology=topology,
                simulation=simulation,
                findings=findings,
                cost_estimate=cost_estimate,
                reason=f"AI provider unavailable ({type(err).__name__}); seamlessly fell back to deterministic analysis.",
            )

    def _build_structured_prompt(
        self,
        *,
        design_name: str,
        topology: Dict[str, Any],
        simulation: Dict[str, Any],
        findings: List[Dict[str, Any]],
        cost_estimate: Dict[str, Any],
    ) -> str:
        compact_context = {
            "design_name": design_name,
            "pattern": topology.get("pattern"),
            "node_count": topology.get("total_nodes"),
            "edge_count": topology.get("total_edges"),
            "simulation_health": simulation.get("overall_health"),
            "estimated_monthly_usd": cost_estimate.get("estimated_monthly_total_usd"),
            "deterministic_findings": [
                {
                    "severity": f.get("severity"),
                    "domain": f.get("domain"),
                    "title": f.get("title"),
                    "affected_resources": f.get("affected_resources"),
                }
                for f in findings[:10]
            ],
        }
        return (
            "You are a senior cloud solutions architect reviewing a CloudLab architecture. "
            "Respond strictly as JSON with keys: executive_summary (string), "
            "prioritized_actions (list of up to 4 objects with title, priority, impact, rationale), "
            "and architectural_tradeoffs (list of strings). Ground all points in this context:\n"
            + json.dumps(compact_context)
        )

    def _call_openai_compatible(self, prompt: str) -> str:
        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": "Output valid JSON only."},
                {"role": "user", "content": prompt},
            ],
            "temperature": 0.2,
            "response_format": {"type": "json_object"},
        }
        req = urllib.request.Request(
            f"{self.base_url}/chat/completions",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {self.api_key}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=self.timeout_sec) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        return body["choices"][0]["message"]["content"]

    def _validate_ai_payload(self, raw_text: str) -> Dict[str, Any]:
        data = json.loads(raw_text)
        summary = str(data.get("executive_summary") or "").strip()
        actions = data.get("prioritized_actions")
        tradeoffs = data.get("architectural_tradeoffs")
        if not summary or not isinstance(actions, list):
            raise ValueError("Invalid AI structured response schema.")
        cleaned_actions = []
        for item in actions[:5]:
            if isinstance(item, dict) and item.get("title"):
                cleaned_actions.append(
                    {
                        "title": str(item["title"]),
                        "priority": str(item.get("priority") or "MEDIUM").upper(),
                        "impact": str(item.get("impact") or "Improves resilience and clarity."),
                        "rationale": str(item.get("rationale") or ""),
                    }
                )
        return {
            "executive_summary": summary,
            "prioritized_actions": cleaned_actions,
            "architectural_tradeoffs": [str(t) for t in (tradeoffs or [])[:4]],
        }

    def _deterministic_fallback(
        self,
        *,
        design_name: str,
        topology: Dict[str, Any],
        simulation: Dict[str, Any],
        findings: List[Dict[str, Any]],
        cost_estimate: Dict[str, Any],
        reason: str,
    ) -> Dict[str, Any]:
        severity_rank = {"critical": 0, "high": 1, "medium": 2, "low": 3, "info": 4}
        ordered = sorted(findings, key=lambda f: severity_rank.get(str(f.get("severity")), 5))

        prioritized_actions = [
            {
                "title": f["recommendation"],
                "priority": str(f.get("severity") or "MEDIUM").upper(),
                "impact": f"Addresses {f.get('domain', 'architecture')} finding: {f.get('title')}",
                "rationale": f.get("explanation") or "",
            }
            for f in ordered[:4]
        ]

        if not prioritized_actions:
            prioritized_actions.append(
                {
                    "title": "Run failure-injection What-If scenarios in Simulation Studio to verify AZ resilience",
                    "priority": "LOW",
                    "impact": "Validates failover behavior under simulated component outages.",
                    "rationale": "All baseline deterministic checks passed with zero high-severity issues.",
                }
            )

        summary = (
            f"'{design_name}' is modeled as a {topology.get('pattern')} with "
            f"{topology.get('total_nodes', 0)} resource(s) and {topology.get('valid_edges', 0)} active link(s). "
            f"Baseline simulation health is {simulation.get('overall_health')}, with "
            f"{len(findings)} deterministic finding(s) and an estimated monthly baseline cost of "
            f"${cost_estimate.get('estimated_monthly_total_usd', 0):.2f} USD."
        )

        return {
            "mode": "deterministic_synthesis",
            "provider": "cloudlab-rule-engine",
            "model": "deterministic-v1",
            "fallback_used": True,
            "fallback_reason": reason,
            "executive_summary": summary,
            "prioritized_actions": prioritized_actions,
            "architectural_tradeoffs": [
                "Adding Multi-AZ replication and secondary compute nodes eliminates single points of failure while increasing monthly baseline cost.",
                "Adding an in-memory cache reduces primary database load for read-heavy traffic at the expense of cache invalidation complexity.",
            ],
        }
