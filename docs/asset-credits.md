# 3D asset credits

The binary files are redistributed from the [Khronos glTF Sample Assets catalog](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/Models.md). BUILDORA sets their placement, orientation, and scale at runtime.

| Local file | Original asset and attribution | License |
| --- | --- | --- |
| `public/models/leather-sofa.glb` | [Sheen Wood Leather Sofa](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SheenWoodLeatherSofa), © 2024 Darmstadt Graphics Group GmbH, improvements by Eric Chadwick, original by Fran Calvente | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for improvements and [CC0](https://creativecommons.org/publicdomain/zero/1.0/) for original |
| `public/models/accent-chair.glb` | [Sheen Chair](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SheenChair), © 2020 Wayfair, LLC, Eric Chadwick | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `public/models/silk-pouf.glb` | [Specular Silk Pouf](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SpecularSilkPouf), © 2023 Wayfair, LLC, Eric Chadwick | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `public/models/glass-lamp.glb` | [Iridescence Lamp](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/IridescenceLamp), © 2022 Wayfair, LLC, Eric Chadwick | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

The maps in `public/materials` use [Sandstone Blocks 05](https://polyhaven.com/a/sandstone_blocks_05) and [Wood Floor](https://polyhaven.com/a/wood_floor) from Poly Haven. The map in `public/lighting` uses [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) by Greg Zaal and Jarod Guest. These assets are [CC0](https://polyhaven.com/license).

The `ph-*.glb` models in `public/models` are [Poly Haven CC0 models](https://polyhaven.com/models). Removing the `ph-` prefix and `.glb` suffix gives the source asset ID for `https://polyhaven.com/a/<asset-id>`. For example, see the [Modern Arm Chair](https://polyhaven.com/a/modern_arm_chair_01), [Sofa 03](https://polyhaven.com/a/sofa_03), [Dining Table](https://polyhaven.com/a/dining_table), and [Potted Plant 02](https://polyhaven.com/a/potted_plant_02). BUILDORA packages the 1K glTF textures and buffers in a single GLB with `node scripts/import-polyhaven.mjs <asset-id>`.

The [Island Tree 02](https://polyhaven.com/a/island_tree_02) geometry was simplified with glTF Transform for the real-time viewer.

The street planting beds use CC0 models [Periwinkle Plant](https://polyhaven.com/a/periwinkle_plant), [Nettle Plant](https://polyhaven.com/a/nettle_plant), and [Crystalline Iceplant](https://polyhaven.com/a/crystalline_iceplant).

The polished stone uses [Marble 01](https://polyhaven.com/a/marble_01) by Rob Tuytel. The evening environment uses [Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky) by Dimitrios Savva, Greg Zaal, and Jarod Guest. Both are [CC0](https://polyhaven.com/license).
