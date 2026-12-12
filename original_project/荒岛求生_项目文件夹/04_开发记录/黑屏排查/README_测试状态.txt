黑屏排查状态
- 原型通过 CDN 加载 Three.js r128、GLTFLoader、inflate、FBXLoader。
- HTML 内含 Base64 模型/动画数据。
- 已有仅保留 Idle 站立动画的测试版，移除了 Run 奔跑动画资源。
- 黑屏根因尚未确认；“动画文件太大”是待验证假设。
下一步：在目标 iPad/浏览器实际打开测试版，再逐项隔离人物模型、Idle动画、CDN和渲染初始化。
