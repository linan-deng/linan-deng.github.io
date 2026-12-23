---
permalink: /
title: ""
excerpt: ""
author_profile: true
redirect_from: 
  - /about/
  - /about.html
---

{% if site.google_scholar_stats_use_cdn %}
{% assign gsDataBaseUrl = "https://cdn.jsdelivr.net/gh/" | append: site.repository | append: "@" %}
{% else %}
{% assign gsDataBaseUrl = "https://raw.githubusercontent.com/" | append: site.repository | append: "/" %}
{% endif %}
{% assign url = gsDataBaseUrl | append: "google-scholar-stats/gs_data_shieldsio.json" %}

<span class='anchor' id='about-me'></span>
# About Me
I am working as a Postdoctoral Researcher in Prof. [Daehyung Park](https://rirolab.kaist.ac.kr/advisor)'s group in Korea Advanced Institute of Science and Technology (KAIST) in August 2026. From August 2025 to July 2026, I was a Postdoctoral Fellow in Prof. [Fumin Zhang](https://fumin-home.hkust.edu.hk/home)’s group in the Hong Kong University of Science and Technology (HKUST). I received my B.E. in Marine Engineering in 2018 and Ph.D. in Mechanical Engineering in 2025 from Huazhong University of Science and Technology (HUST), advised by Prof. [Han Ding](http://faculty.hust.edu.cn/dinghan1/zh_CN/index.htm) and Prof. [Ye Yuan](http://faculty.hust.edu.cn/yeyuan/zh_CN/index/752531/list/index.htm). My CV is [here](../images/CV_Linan_Deng.pdf).

My research focuses on enabling robots to perform dexterous manipulation in unstructured, contact-rich environments by tightly integrating tactile perception, physical interaction, and robot learning. I work on flexible tactile sensors, visual-tactile manipulation policies, and their deployment on real-world platforms such as soft grippers, dexterous hands, and humanoid robots, with applications including deformable-object grasping, in-hand manipulation, and granular-media excavation.

<!-- My publications can be found on <a href='https://scholar.google.com/citations?user=28u-d90AAAAJ'><img src="https://img.shields.io/endpoint?url={{ url | url_encode }}&logo=Google%20Scholar&labelColor=f6f6f6&color=9cf&style=flat&label=citations"></a>. -->

# 🔥 News
<!-- - 2026.08. Will work in Korea Advanced Institute of Science and Technology! -->
- 2026.11. One paper was accepted by **IEEE Transactions on Systems, Man, and Cybernetics: Systems**.
- 2026.10. One paper was accepted by **Neurocomputing**, one paper was accepted by **RiTA**.
- 2026.08. Working as a Postdoctoral Researcher in Prof. [Daehyung Park](https://rirolab.kaist.ac.kr/advisor)'s group in Korea Advanced Institute of Science and Technology!
- 2026.05. One paper was accepted by **National Science Review**. DexAnyTwist, a general method for dexterous twisting proposed by my collaborator [Xing Liu](https://scholar.google.com/citations?user=2_cqBv8AAAAJ&hl=en&oi=sra).
- 2025.08. Working as a Postdoctoral Fellow in Prof. [Fumin Zhang](https://fumin-home.hkust.edu.hk/home)'s group in Hong Kong University of Science and Technology!
- 2025.01. 🎉🎉 Welcome to my personal website!

# 📝 Publications

<!--#################################################################################################################-->
<div class='paper-box'>
  <div class='paper-box-image'>
    <div>
      <div class="badge">Neurocomputing 2027</div>
      <img src='images/Neurocomputing-2027-in_hand_reorientation.jpg' alt="Framework for planning and executing sequences of in-hand rotation policies" width="100%">
    </div>
  </div>
<div class='paper-box-text' markdown="1">
**Leveraging large language models for policy sequence planning in in-hand reorientation**

Xing Liu, Jun Wan, **Linan Deng**, Yunlong Dong, and Zelin Deng\*

[Paper](https://doi.org/10.1016/j.neucom.2026.135810) \| [Cite](/citations/leveraging-large-language-models-for-policy-sequence-planning-in-in-hand-reorientation.txt) \| [Project](https://sites.google.com/view/lmp-manipulation/)

- A language model sequences learned rotation policies to move a cube to a target orientation, checks whether the plan can be executed, and replans using feedback from the hand.
</div>
</div>

<div class='paper-box'>
  <div class='paper-box-image'>
    <div>
      <div class="badge">TSMC-S 2026</div>
      <img src='images/TSMC-2026-dexterous_transfer.png' alt="Four dimensions of transfer in dexterous manipulation" width="100%">
    </div>
  </div>
<div class='paper-box-text' markdown="1">
**Transfer Learning for Robotic Dexterous Manipulation: A Survey Across Environment, Embodiment, Object, and Skill Dimensions**

Guijun Ma, Yuzhe Wang, Xiaoyou Duan, Ke Li, Kaiqi Fang, Xing Liu, **Linan Deng**, Ye Yuan\*, and Han Ding

[Paper](https://ieeexplore.ieee.org/abstract/document/11829446) \| [Cite](/citations/transfer-learning-for-robotic-dexterous-manipulation-a-survey-across-environment-embodiment-object-and-skill-dimensions.txt)

- Surveyed how dexterous manipulation policies transfer across environments, robot hands, objects, and skills.
</div>
</div>

<div class='paper-box'>
  <div class='paper-box-image'>
    <div>
      <div class="badge">RiTA 2026</div>
      <img src='images/RiTA-2026-portable_gaze_data_collection.jpg' alt="Portable data collection system with a handheld gripper and gaze-tracking glasses" width="100%">
    </div>
  </div>
<div class='paper-box-text' markdown="1">
**A Portable Data Collection System with Human Gaze toward Coarse-to-Fine Imitation Learning**

Joonwoo Hur, **Linan Deng**, Jiung Yang, Nayoung Oh, Kyunggeune Oh, and Daehyung Park\*

[Paper](https://arxiv.org/abs/2612.12717) \| [Cite](/citations/a-portable-data-collection-system-with-human-gaze-toward-coarse-to-fine-imitation-learning.txt)

- Developed a portable system that synchronously records gripper actions, human gaze, and visual observations for coarse-to-fine imitation learning without external tracking hardware.
</div>
</div>

<!--#################################################################################################################-->
<div class='paper-box'>
  <div class='paper-box-image'>
    <div>
      <div class="badge">NSR 2026</div>
      <img src="https://prevalenter.github.io/dexanytwist.github.io/static/images/head.jpg" alt="DexAnyTwist" width="100%">
    </div>
  </div>
<div class='paper-box-text' markdown="1">
**DexAnyTwist: Learning General Dexterous Twisting with Hybrid Manipulation System Identification**

Xing Liu, Yunlong Dong, Jun Wan, **Linan Deng**, Feng Hua, Yi Shen, Min Yu, Guijun Ma, Cheng Cheng, Haitao Song, Han Ding, and Ye Yuan\*

[Paper](https://academic.oup.com/nsr/advance-article/doi/10.1093/nsr/nwag351/8704707) \| [Cite](/citations/dexanytwist-learning-general-dexterous-twisting-with-hybrid-manipulation-system-identification.txt) \| [Project](https://prevalenter.github.io/dexanytwist.github.io)

- Proposed a general dexterous twisting method called DexAnyTwist.
</div>
</div>

<!--#################################################################################################################-->
<div class='paper-box'>
  <div class='paper-box-image'>
    <div>
      <div class="badge">ICIRA 2025</div>
      <img src='images/ICIRA-2025-visual_tactile_excavation.gif' alt="sym" width="100%">
    </div>
  </div>
<div class='paper-box-text' markdown="1">
**Visual-Tactile Fusion-Driven Diffusion Policy for Robotic Excavation of Semi-Buried Objects in Granular Media**
  
**Linan Deng**, Xing Liu, Yunlong Dong, Guijun Ma, Feng Hua, Cheng Cheng, and Zuogong Yue*

[Paper](https://link.springer.com/content/pdf/10.1007/978-981-95-2101-2_37.pdf?pdf=inline%20link) \| [Cite](/citations/visual-tactile-fusion-driven-diffusion-policy-for-robotic-excavation-of-semi-buried-object-in-granular-media.txt)

- Proposed a visual-tactile fusion-driven diffusion policy for excavating semi-buried objects in granular media. 
</div>
</div>

<!--#################################################################################################################-->
<div class='paper-box'>
  <div class='paper-box-image'>
    <div>
      <div class="badge">TMech 2025</div>
      <img src='images/TMech-2025-egg_grasp.gif' alt="sym" width="100%">
    </div>
  </div>
<div class='paper-box-text' markdown="1">
**A Robotic Tactile Excavation System for Excavating Objects Buried in Granular Materials**
  
**Linan Deng**, Yasen Wang, Zuogong Yue, and Zhi Li*

[Paper](https://ieeexplore.ieee.org/document/10884066) \| [Cite](/citations/a-robotic-tactile-excavation-system-for-excavating-objects-buried-in-granular-materials.txt)

- Developed a robotic tactile excavation system for excavating fully-buried objects via only multi-modal tactile sensing. 
</div>
</div>

<!--#################################################################################################################-->
<div class='paper-box'>
  <div class='paper-box-image'>
    <div>
      <div class="badge">TIM 2024</div>
      <img src='images/TIM-2024-tactile_grasp.gif' alt="sym" width="100%">
    </div>
  </div>
<div class='paper-box-text' markdown="1">
**Active Learning-Aided Design of a Flexible Tactile Sensor Array for Recognizing Properties of Deformable Objects**
  
**Linan Deng**, Jinghao Zhang, Zuogong Yue, Zhi Li, Ye Yuan*, and Han Ding

[Paper](https://ieeexplore.ieee.org/abstract/document/10648826/) \| [Cite](/citations/active-learning-aided-design-of-a-flexible-tactile-sensor-array-for-recognizing-properties-of-deformable-objects.txt)
  
- Proposed an active learning-aided design framework to explore the optimum sensitiviy of the tactile sensor array.
</div>
</div>

<!--#################################################################################################################-->
<div class='paper-box'>
  <div class='paper-box-image'>
    <div>
      <div class="badge">TMech 2023</div>
      <img src='images/TMech-2023-bimanual_soft_manipulator.png' alt="sym" width="100%">
    </div>
  </div>
<div class='paper-box-text' markdown="1">
**Planning and Motion Control for Underwater Bimanual Soft Manipulator in Underwater Grasping Task**
  
Yi Shen, Ruochen Tai, Jinghao Zhang, **Linan Deng**, Ye Yuan\*, Rong Su, Fumin Zhang, and Han Ding

[Paper](https://ieeexplore.ieee.org/abstract/document/10339910/) \| [Cite](/citations/planning-and-motion-control-for-underwater-bimanual-soft-manipulator-in-underwater-grasping-task.txt)
  
- This work presents a planning and motion control framework for underwater bimanual soft manipulator in underwater grasping task.
</div>
</div>

<!--#################################################################################################################-->
<div class='paper-box'>
  <div class='paper-box-image'>
    <div><div class="badge">TMech 2022</div>
      <img src='images/TMech-2022-soft_manipulator.gif' alt="sym" width="100%">
    </div>
  </div>
<div class='paper-box-text' markdown="1">
**Kinematic Control for Crossed-Fiber-Reinforced Soft Manipulator Using Sparse Bayesian Learning**
  
Yi Shen, **Linan Deng**, Ye Yuan\*, Fumin Zhang, and Han Ding

[Paper](https://ieeexplore.ieee.org/abstract/document/9750893/) \| [Cite](/citations/kinematic-control-for-crossed-fiber-reinforced-soft-manipulator-using-sparse-bayesian-learning.txt)
  
- This work presents a hydrostatic-skeleton-inspired soft manipulator with crossed-fiber and hybrid-material structures for controllable worm-like bending. A sparse-Bayesian-learning-based kinematic model and feedback controller enable accurate, low-vibration motion tracking.
</div>
</div>

<!--#################################################################################################################-->
<div class='paper-box'>
  <div class='paper-box-image'>
    <div>
      <div class="badge">ICRA 2022</div>
      <img src='images/ICRA-2022-joint_sensing.gif' alt="sym" width="100%">
    </div>
  </div>
<div class='paper-box-text' markdown="1">
**Sen-Glove: A Lightweight Wearable Glove for Hand Assistance with Soft Joint Sensing**
  
**Linan Deng**, Yi Shen, Yang Hong, Yunlong Dong, Xin He*, Ye Yuan, Zhi Li, and Han Ding

[Paper](https://ieeexplore.ieee.org/abstract/document/9812412) \| [Cite](/citations/sen-glove-a-lightweight-wearable-glove-for-hand-assistance-with-soft-joint-sensing.txt)

<!-- <strong><span class='show_paper_citations' data='28u-d90AAAAJ:UeHWp8X0CEIC'></span></strong> -->

- Proposed an active learning-aided design framework to explore the optimum sensitiviy of the tactile sensor array.
</div>
</div>

<!--#################################################################################################################-->

## Journal Papers
- Xing Liu, Jun Wan, **Linan Deng**, Yunlong Dong, and Zelin Deng\*. (2027). Leveraging large language models for policy sequence planning in in-hand reorientation. _Neurocomputing_, 714, 135810. [Paper](https://doi.org/10.1016/j.neucom.2026.135810) \| [Cite](/citations/leveraging-large-language-models-for-policy-sequence-planning-in-in-hand-reorientation.txt) \| [Project](https://sites.google.com/view/lmp-manipulation/)
- Guijun Ma, Yuzhe Wang, Xiaoyou Duan, Ke Li, Kaiqi Fang, Xing Liu, **Linan Deng**, Ye Yuan\*, and Han Ding. (2026). Transfer Learning for Robotic Dexterous Manipulation: A Survey Across Environment, Embodiment, Object, and Skill Dimensions. _IEEE Transactions on Systems, Man, and Cybernetics: Systems_, 1-18. [Paper](https://ieeexplore.ieee.org/abstract/document/11829446) \| [Cite](/citations/transfer-learning-for-robotic-dexterous-manipulation-a-survey-across-environment-embodiment-object-and-skill-dimensions.txt)
- **Linan Deng**, Xing Liu, Lin Hong, Feng Hua, Guijun Ma, Zuogong Yue\*, and Fumin Zhang. Residual Fault Adaptation for Dexterous In-Hand Manipulation Under Runtime Joint Faults. (Under review) [Paper](https://arxiv.org/abs/2609.17404) \| [Cite](/citations/residual-fault-adaptation-for-dexterous-in-hand-manipulation-under-runtime-joint-faults.txt)
- Xing Liu, Yunlong Dong, Jun Wan, **Linan Deng**, Feng Hua, Yi Shen, Min Yu, Guijun Ma, Cheng Cheng, Haitao Song, Han Ding, and Ye Yuan\*. (2026). DexAnyTwist: Learning General Dexterous Twisting with Hybrid Manipulation System Identification. _National Science Review_, nwag351. [Paper](https://academic.oup.com/nsr/advance-article/doi/10.1093/nsr/nwag351/8704707) \| [Cite](/citations/dexanytwist-learning-general-dexterous-twisting-with-hybrid-manipulation-system-identification.txt) \| [Project](https://prevalenter.github.io/dexanytwist.github.io)
- **Linan Deng**, Yasen Wang, Zuogong Yue, and Zhi Li\*. (2025). A Robotic Tactile Excavation System for Excavating Objects Buried in Granular Materials. _IEEE/ASME Transactions on Mechatronics_, 30(6), 7112-7124. [Paper](https://ieeexplore.ieee.org/document/10884066) \| [Cite](/citations/a-robotic-tactile-excavation-system-for-excavating-objects-buried-in-granular-materials.txt)
- **Linan Deng**, Jinghao Zhang, Zuogong Yue, Zhi Li, Ye Yuan\*, and Han Ding. (2024). Active Learning-Aided Design of a Flexible Tactile Sensor Array for Recognizing Properties of Deformable Objects. _IEEE Transactions on Instrumentation and Measurement_, 73, 1-11. [Paper](https://ieeexplore.ieee.org/abstract/document/10648826/) \| [Cite](/citations/active-learning-aided-design-of-a-flexible-tactile-sensor-array-for-recognizing-properties-of-deformable-objects.txt)
- Yi Shen, Ruochen Tai, Jinghao Zhang, **Linan Deng**, Ye Yuan\*, Rong Su, Fumin Zhang, and Han Ding. (2023). Planning and Motion Control for Underwater Bimanual Soft Manipulator in Underwater Grasping Task. _IEEE/ASME Transactions on Mechatronics_, 29(4), 2487-2498. [Paper](https://ieeexplore.ieee.org/abstract/document/10339910/) \| [Cite](/citations/planning-and-motion-control-for-underwater-bimanual-soft-manipulator-in-underwater-grasping-task.txt)
- Yi Shen, **Linan Deng**, Ye Yuan\*, Fumin Zhang, and Han Ding. (2022). Kinematic Control for Crossed-Fiber-Reinforced Soft Manipulator Using Sparse Bayesian Learning. IEEE/ASME Transactions on Mechatronics, 27(2), 611-622. [Paper](https://ieeexplore.ieee.org/abstract/document/9750893/) \| [Cite](/citations/kinematic-control-for-crossed-fiber-reinforced-soft-manipulator-using-sparse-bayesian-learning.txt)
- **Linan Deng**, Yi Shen, Genglin Fan, Xin He, Zhi Li\*, and Ye Yuan. (2022). Design of a Soft Gripper with Improved Microfluidic Tactile Sensors for Classification of Deformable Objects. _IEEE Robotics and Automation Letters_, 7(2), 5607-5614. [Paper](https://ieeexplore.ieee.org/abstract/document/9732681/) \| [Cite](/citations/design-of-a-soft-gripper-with-improved-microfluidic-tactile-sensors-for-classification-of-deformable-objects.txt)

## Conference Papers
- Joonwoo Hur, **Linan Deng**, Jiung Yang, Nayoung Oh, Kyunggeune Oh, and Daehyung Park\*. (2026, December). A Portable Data Collection System with Human Gaze toward Coarse-to-Fine Imitation Learning. In _International Conference on Robot Intelligence Technology and Applications (RiTA)_. [Paper](https://arxiv.org/abs/2612.12717) \| [Cite](/citations/a-portable-data-collection-system-with-human-gaze-toward-coarse-to-fine-imitation-learning.txt)
- **Linan Deng**, Xing Liu, Yunlong Dong, Guijun Ma, Feng Hua, Cheng Cheng, and Zuogong Yue\*. (2025, August). Visual-Tactile Fusion-Driven Diffusion Policy for Robotic Excavation of Semi-buried Object in Granular Media. In _International Conference on Intelligent Robotics and Applications_ (pp. 447-459). Singapore: Springer Nature Singapore. [Paper](https://link.springer.com/content/pdf/10.1007/978-981-95-2101-2_37.pdf?pdf=inline%20link) \| [Cite](/citations/visual-tactile-fusion-driven-diffusion-policy-for-robotic-excavation-of-semi-buried-object-in-granular-media.txt)
- Jingyu Yang*, Yi Shen, and **Linan Deng**. Continual Contrastive Anomaly Detection under Natural Data Distribution Shifts. In _2023 8th International Conference on Automation, Control and Robotics Engineering (CACRE)_ (pp. 144-149). IEEE. [Paper](https://ieeexplore.ieee.org/abstract/document/10208545/) \| [Cite](/citations/continual-contrastive-anomaly-detection-under-natural-data-distribution-shifts.txt)
- **Linan Deng**, Yi Shen, Yang Hong, Yunlong Dong, Xin He\*, Ye Yuan, Zhi Li, and Han Ding. (2022, May). Sen-glove: A lightweight wearable glove for hand assistance with soft joint sensing. In _2022 International Conference on Robotics and Automation (ICRA)_ (pp. 5170-5175). IEEE. [Paper](https://ieeexplore.ieee.org/abstract/document/9812412) \| [Cite](/citations/sen-glove-a-lightweight-wearable-glove-for-hand-assistance-with-soft-joint-sensing.txt)
- Ming Liu, Yang Hong, and **Linan Deng**\*. (2022, August). Research on data construction and classification of deformable objects grasped by soft hand with multi-source information fusion. In _2022 34th Chinese Control and Decision Conference (CCDC)_ (pp. 6272-6276). IEEE. [Paper](https://ieeexplore.ieee.org/document/10034084) \| [Cite](/citations/research-on-data-construction-and-classification-of-deformable-objects-grasped-by-soft-hand-with-multi-source-information-fusion.txt)
- Genglin Fan, Xiuchuan Tang\*, Yi Shen, and **Linan Deng**. (2021, July). Model predictive control method for multi-motor system with dead zone. In _2021 6th International Conference on Automation, Control and Robotics Engineering (CACRE)_ (pp. 333-337). IEEE. [Paper](https://ieeexplore.ieee.org/abstract/document/9501335/) \| [Cite](/citations/model-predictive-control-method-for-multi-motor-system-with-dead-zone.txt)

## National Invention Patents
- CN112880547B. Ye Yuan, **Linan Deng**, Yi Shen, Genglin Fan, and Yang Hong. Liquid metal-based tactile sensor, array
and preparation method thereof (一种基于液态金属的触觉传感器、阵列及其制备方法)
- CN113576832B. Ye Yuan, **Linan Deng**, Yi Shen, Genglin Fan, and Ming Liu. Cable-driven modular soft rehabilitation
glove (一种线驱模块化软体康复手套)
- CN110400306B. Zelin Deng, Yunlong Dong, **Linan Deng**, Xiuchuan Tang, Lianhua Deng, and Renguang Cao. Non-woven fabric defect
detection method based on morphological fltering and convolutional neural network (基于形态学滤波和卷积神经网络的无纺布疵点检测方法)
- CN112229553B. Ye Yuan, Genglin Fan, Yi Shen, **Linan Deng**, and Xiuchuan Tang. Flexible tactile sensor based on light
attenuation, array and preparation method thereof (一种基于光衰减的柔性触觉传感器、阵列及其制备方法)
- CN120516695A. Ye Yuan, Xin Sun, Han Ding, Cheng Cheng, **Linan Deng**, Zuogong Yue, Feng Hua, Zeyuan Yang, Xing Liu, Shichuang Wang, and Guijun Ma. Reorientation method of aviation parts with dexterous hands based on reinforcement
learning and imitation learning (基于强化学习与模仿学习的灵巧手航空部件重定向方法)
- CN118330773A. Ye Yuan, Zelin Deng, Xin Sun, and **Linan Deng**. Underwater object detection method and
system (一种水下物体探测方法及系统)
- CN112454421A. Ye Yuan, Yi Shen, **Linan Deng**, Yunlong Dong, and Xiuchuan Tang. Pneumatic worm-like soft manipulator
and preparation method thereof (一种气动仿蠕虫软体操纵臂及其制备方法)
- CN114274162A. Ye Yuan, Jinghao Zhang, Yi Shen, and **Linan Deng**. Dielectric elastomer actuator, ﬂexible foot, and
starfsh-like soft robot (一种介电弹性体驱动器、柔性足和仿海星软体机器人)

<!--
## National Utility Model Patents
- CN213859341U. Ye Yuan, Yi Shen, **Linan Deng**, Yunlong Dong, and Xiuchuan Tang. A pneumatic worm-like soft manipulator (一种气动仿蠕虫软体操纵臂)
- CN217778958U. Ye Yuan, Yuzhe Li, **Linan Deng**, Yi Shen, and Jinghao Zhang. A butterfly-inspired flying robot based on dielectric elastomer actuators (一种基于介电弹性体驱动器的蝴蝶仿生飞行机器人)
- CN213422490U. Ye Yuan, Genglin Fan, Yi Shen, **Linan Deng**, and Xiuchuan Tang. A flexible tactile sensor and array based on optical attenuation (一种基于光衰减的柔性触觉传感器及阵列)
- CN216185962U. Ye Yuan, Yilin Han, Yi Shen, **Linan Deng**, and Genglin Fan. A fish-inspired swimming robot based on dielectric elastomer linear actuators (一种基于介电弹性体伸缩驱动器的鱼仿生游泳机器人)
- CN216185961U. Ye Yuan, Liwen Xiao, Yi Shen, **Linan Deng**, and Genglin Fan. A frog-inspired swimming robot based on dielectric elastomer linear actuators (一种基于介电弹性体伸缩驱动器的青蛙仿生游泳机器人)
-->

# 🎖 Honors and Awards
## Competition
- 2023.09. China International College Students' "Internet+" Innovation Entrepreneurship Competition (Bronze Prize in HUST)
- 2022.08. Artificial Intelligence Conference and Entrepreneurs Summit Forum of China's Optics Valley (Best Student Poster Award)
- 2022.08. China Postgraduate Robot Innovation and Design Competition (National Third Prize)
- 2015.11. Chinese Mathematics Competitions (National Second Prize)

## Others
- 2023.12. Scholarship for Outstanding Doctoral Students, HUST
- 2022.12. Third Prize of Zhixing Scholarship, HUST
- 2021.11. Excellent Postgraduate Cadre, HUST
- 2018.06. Outstanding Graduate, HUST

# 📖 Educations
- 2019.09 - 2025.07. Ph.D. in Mechanical Engineering. School of Mechanical Science and Engineering, Huazhong University of Science and Technology.
  <br>Supervisors: Prof. [Han Ding](http://faculty.hust.edu.cn/dinghan1/zh_CN/index.htm), Prof. [Ye Yuan](http://faculty.hust.edu.cn/yeyuan/zh_CN/index/752531/list/index.htm) 
- 2018.09 - 2019.07. China-EU Institute for Clean and Renewable Energy, Huazhong University of Science and Technology.
- 2014.09 - 2018.07. B.E. in Marine Engineering. School of Naval Architecture and Ocean Engineering, Huazhong University of Science and Technology.

# 💬 Experiences
## Review Activities
- IEEE/ASME Transactions on Mechatronics (T-Mech) (2026)
- IEEE Transactions on Instrumentation and Measurement (TIM) (2025)
- IEEE Transactions on Haptics (ToH) (2026)
- IEEE Robotics and Automation Letters (RA-L) (2021)
- Journal of Computational Design and Engineering (2026)
- IEEE International Conference on Robotics and Automation (ICRA) (2021, 2022, 2026, 2027)
- IEEE/RSJ International Conference on Intelligent Robots and Systems (IROS) (2021, 2026)
- Robotics: Science and Systems (RSS) (2027)
- IEEE-RAS International Conference on Soft Robotics (RoboSoft) (2025)
- IEEE‑RAS International Conference on Humanoid Robots (Humanoids) (2026)
- International Conference on Robot Intelligence Technology and Applications (RiTA) (2026)
- Chinese Control and Decision Conference (CCDC) (2022)

## Invited Talks

<!-- 娉ㄩ噴鍐呭
# 馃捇 Internships
- *2019.05 - 2020.02*. [Lorem](https://github.com/), China.
 -->
