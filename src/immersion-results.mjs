export const immersionResults={
  "sources": {
    "src/immersion.mjs": "7a193f4092fab53abdc9a76b8a0ce8830e4254f15f9f68ee2255e6ef43935a56",
    "src/ray.mjs": "0fb2b29766668d2e428f3b99432c9c1d68d279a05b360ed560c22e1222d640ab",
    "src/image.mjs": "724c1a64686e712889d26d78197d47c6645f602c058fc71d8db9a95e3927e88b",
    "src/diagnostics.mjs": "577940300549216f5c5958dc98643ea3a9522d0695f753e7ca2d82df50c651ee",
    "validation/immersion.py": "862c701b9f9d0ff9f97e26996f421228daf1b332ec5ae8471bda5b25a1425a03",
    "validation/immersion.mjs": "d4dbfb6da67759980e3ea77b9b3a9bcf7c323155d7311bb7d49d0dda617f2727"
  },
  "records": [
    {
      "file": "sdh_61.mat",
      "sha256": "28f42bb341116cb7766a28d22b6f87f9ff8b5a0320a12751ded6ee617689dade",
      "pose": {
        "h0": 29.826610615384617,
        "angle": 12.521726112587526,
        "wallRms": 0.00883688734295593
      },
      "g": {
        "x0": 0,
        "z0": 5,
        "dx": 0.25,
        "dz": 0.25,
        "w": 361,
        "h": 121
      },
      "rows": [
        {
          "mode": "L-L",
          "speed": 6.32,
          "model": "fermat",
          "incomplete": 0,
          "x": 45.5,
          "z": 20,
          "value": 0.0017417725374211498,
          "refined": {
            "x": 45.55227743229473,
            "z": 19.963868378815153,
            "refined": true
          },
          "pixelDifference": 1.4169698400734454e-13,
          "distance": 0.5
        },
        {
          "mode": "T-T",
          "speed": 3.13,
          "model": "fermat",
          "incomplete": 0,
          "x": 46,
          "z": 19.75,
          "value": 0.001835826685072353,
          "refined": {
            "x": 46.11490147416587,
            "z": 19.588868279936538,
            "refined": true
          },
          "pixelDifference": 8.270738694610147e-13,
          "distance": 0.25
        },
        {
          "mode": "L-L",
          "speed": 6.32,
          "model": "straight",
          "incomplete": 0,
          "x": 56.5,
          "z": 31.75,
          "value": 0.0012638857292561292,
          "refined": {
            "x": 56.61349974387137,
            "z": 31.834376487924274,
            "refined": true
          },
          "pixelDifference": 2.7059149192154575e-13,
          "distance": 15.757934509319425
        }
      ]
    },
    {
      "file": "notch_61.mat",
      "sha256": "20614d780f10310cc1f5ea3c4df06b2e88f34adbe5d50316c8c6928b59acc9dc",
      "pose": {
        "h0": 29.932981961538452,
        "angle": 12.50863687620641,
        "wallRms": 0.009904472550526396
      },
      "g": {
        "x0": 0,
        "z0": 5,
        "dx": 0.25,
        "dz": 0.25,
        "w": 361,
        "h": 121
      },
      "rows": [
        {
          "mode": "L-L",
          "speed": 6.32,
          "model": "fermat",
          "incomplete": 0,
          "x": 44.75,
          "z": 18.75,
          "value": 0.0015719138866867096,
          "refined": {
            "x": 44.78719778789541,
            "z": 18.767589744738316,
            "refined": true
          },
          "pixelDifference": 1.634275614142977e-12,
          "distance": 1.7677669529663689
        },
        {
          "mode": "T-T",
          "speed": 3.13,
          "model": "fermat",
          "incomplete": 0,
          "x": 24.5,
          "z": 19.5,
          "value": 0.0013992628003023095,
          "refined": {
            "x": 24.541575303106583,
            "z": 19.52363029796583,
            "refined": true
          },
          "pixelDifference": 8.79776069703797e-12,
          "distance": 21.50581316760657
        },
        {
          "mode": "L-L",
          "speed": 6.32,
          "model": "straight",
          "incomplete": 0,
          "x": 55.75,
          "z": 30.5,
          "value": 0.0009517709902002693,
          "refined": {
            "x": 55.80744835721649,
            "z": 30.444279578140005,
            "refined": true
          },
          "pixelDifference": 8.457871989581145e-13,
          "distance": 14.3287298809071
        }
      ]
    }
  ]
}
