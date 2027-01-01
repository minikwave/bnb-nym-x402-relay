const january = {
  "src": "../report/recheck-2027-01-01.json",
  "entry": 2031,
  "runs": [
    {
      "exit": 3320,
      "pass": false,
      "firstWssMs": 1914,
      "readyMs": 9815,
      "ipChanged": null,
      "appSockets": 0,
      "mix": [
        {
          "ms": 60016,
          "ok": false,
          "status": null,
          "detail": "TIMEOUT"
        },
        {
          "ms": 95002,
          "ok": false,
          "status": null,
          "detail": "TIMEOUT"
        },
        {
          "ms": 95005,
          "ok": false,
          "status": null,
          "detail": "TIMEOUT"
        },
        null,
        {
          "ms": 95027,
          "ok": false,
          "status": null,
          "detail": "TIMEOUT"
        }
      ],
      "directMs": 399,
      "directBlock": "151805073"
    },
    {
      "exit": "automatic",
      "pass": true,
      "firstWssMs": 1985,
      "readyMs": 11900,
      "ipChanged": true,
      "appSockets": 0,
      "mix": [
        {
          "ms": 6273,
          "ok": true,
          "status": 200,
          "detail": null
        },
        {
          "ms": 17291,
          "ok": true,
          "status": 402,
          "detail": null
        },
        {
          "ms": 19295,
          "ok": true,
          "status": 200,
          "detail": 97
        },
        {
          "ms": 886,
          "ok": true,
          "status": null,
          "detail": "151805862"
        },
        {
          "ms": 21461,
          "ok": true,
          "status": 200,
          "detail": 69
        }
      ],
      "directMs": 364,
      "directBlock": "151805866"
    }
  ],
  "offer": {
    "version": 2,
    "network": "eip155:8453",
    "amount": "2000",
    "sha256": "dcf7cf0933c8bd2dfd3d3b8eff3d358e48c47bc769ee979069053e542482f2dc"
  }
};
