#!/usr/bin/env python3
import argparse, concurrent.futures, json, time, urllib.error, urllib.request
from collections import Counter
from statistics import mean

def percentile(values, percent):
    ordered = sorted(values)
    if not ordered:
        return 0
    return ordered[round((len(ordered) - 1) * percent / 100)]

def request_once(url, timeout):
    start = time.perf_counter()
    status = None
    error = None
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "CloudLab-Phase-15.5-Performance-Test"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            status = resp.status
            resp.read()
    except urllib.error.HTTPError as exc:
        status = exc.code
        error = str(exc)
    except Exception as exc:
        error = str(exc)
    return {"status": status, "latency_ms": (time.perf_counter() - start) * 1000, "error": error}

def main():
    ap = argparse.ArgumentParser(description="Controlled CloudLab HTTP performance benchmark")
    ap.add_argument("--url", required=True)
    ap.add_argument("--requests", type=int, default=60)
    ap.add_argument("--concurrency", type=int, default=1)
    ap.add_argument("--timeout", type=int, default=10)
    args = ap.parse_args()
    if args.requests < 1 or args.concurrency < 1:
        ap.error("Requests and concurrency must be positive")
    if args.concurrency > 10:
        ap.error("Maximum allowed concurrency is 10 for this test")
    start = time.perf_counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.concurrency) as ex:
        results = list(ex.map(lambda _: request_once(args.url, args.timeout), range(args.requests)))
    total = time.perf_counter() - start
    lats = [r["latency_ms"] for r in results]
    statuses = Counter(str(r["status"]) if r["status"] is not None else "ERROR" for r in results)
    errors = [r["error"] for r in results if r["error"]]
    summary = {
        "url": args.url,
        "requests": args.requests,
        "concurrency": args.concurrency,
        "successful_http_2xx": sum(1 for r in results if r["status"] is not None and 200 <= r["status"] < 300),
        "http_status_counts": dict(statuses),
        "errors": len(errors),
        "duration_seconds": round(total, 3),
        "throughput_requests_per_second": round(args.requests / total, 2) if total else 0,
        "latency_ms": {
            "min": round(min(lats), 2),
            "mean": round(mean(lats), 2),
            "p50": round(percentile(lats, 50), 2),
            "p95": round(percentile(lats, 95), 2),
            "p99": round(percentile(lats, 99), 2),
            "max": round(max(lats), 2),
        },
        "sample_errors": errors[:5],
    }
    print(json.dumps(summary, indent=2))

if __name__ == "__main__":
    main()
