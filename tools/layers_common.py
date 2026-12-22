"""Shared helpers for cutting the approved stills into layers."""
import json, os
import cv2, numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'website', 'images')
OUT = os.path.join(ROOT, 'scenes')

def load(name):
    im = cv2.imread(os.path.join(ROOT, name), cv2.IMREAD_GRAYSCALE)
    return im.astype(np.float32) / 255

def save(name, grey, alpha=None, width=None, q=80):
    g = np.clip(grey * 255, 0, 255).astype(np.uint8)
    im = cv2.merge([g, g, g] + ([np.clip(alpha * 255, 0, 255).astype(np.uint8)] if alpha is not None else []))
    if width and width != im.shape[1]:
        im = cv2.resize(im, (width, round(im.shape[0] * width / im.shape[1])), interpolation=cv2.INTER_AREA)
    path = os.path.join(OUT, name)
    cv2.imwrite(path, im, [cv2.IMWRITE_WEBP_QUALITY, q])
    print(name, im.shape[1], im.shape[0], os.path.getsize(path) // 1024, 'KB')

def poly(shape, pts, feather=0):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.round(np.array(pts, float) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    m = m.astype(np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), feather) if feather else m

def inpaint(img, mask, r=6):
    return cv2.inpaint((np.clip(img, 0, 1) * 255).astype(np.uint8), (mask > .01).astype(np.uint8), r, cv2.INPAINT_TELEA).astype(np.float32) / 255
