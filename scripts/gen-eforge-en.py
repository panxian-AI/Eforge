# -*- coding: utf-8 -*-
"""生成 src/i18n/eforgeEnglish.ts —— eforge 内容包的英文词条表。

按真实 id 键控（中文名微调不会让译文失效），描述按中文原文键控。
生成后在 TS 侧用 registerCatalogEnglish 注册到既有翻译通道。
"""
import json
import re
from pathlib import Path

ITEM_NAMES = {
    "ef_originium_ore": "Originium Ore",
    "ef_amethyst_ore": "Amethyst Ore",
    "ef_blueiron_ore": "Blue Iron Ore",
    "ef_originium_powder": "Originium Powder",
    "ef_amethyst_powder": "Amethyst Powder",
    "ef_blueiron_powder": "Blue Iron Powder",
    "ef_crystal_shell": "Crystal Shell",
    "ef_amethyst_fiber": "Amethyst Fiber",
    "ef_blueiron_ingot": "Blue Iron Ingot",
    "ef_amethyst_part": "Amethyst Part",
    "ef_iron_part": "Iron Part",
    "ef_low_battery": "Valley Battery (Low)",
    "ef_mid_battery": "Valley Battery (Mid)",
    "ef_high_battery": "Valley Battery (High)",
    "ef_wuling_low_battery": "Wuling Battery (Low)",
    "ef_wuling_mid_battery": "Wuling Battery (Mid)",
    "ef_wuling_high_battery": "Wuling Battery (High)",
    "ef_water": "Clear Water",
    "ef_drop_dog_1": "Beast Meat",
    "ef_drop_erhound_1": "Pungent Dried Meat",
    "ef_drop_firebat_1": "Prismatic Fat",
    "ef_drop_slimeml_1": "Insect Meat",
    "ef_drop_hsfly_1": "Lamp-Bug Lantern Pendant",
    "ef_drop_hscrane_1": "Bamboo-Grove Pupa",
    "ef_bug_glow": "Glow-Shell Bug",
    "ef_bug_scorch": "Scorch-Shell Bug",
    "ef_drop_wgslime_1": "Tenacious Water",
    "ef_drop_wgthorns_1": "Natural Sparkling Water",
    "ef_drop_wgshoal_1": "Cloying Black Water",
    "ef_drop_wgabyss_1": "Quick-Aged Brew",
    "ef_drop_hshog_1": "Ball-Spike Beast Liver",
    "ef_drop_hstiger_1": "Long Fur of the Blaze Beast",
    "ef_drop_hsbear_1": "Braid of the Roar Beast",
    "ef_drop_sandb_1": "Great Axe Horn",
    "ef_drop_jzogre_1": "Tail-Tip Gold Carapace",
    "ef_drop_mimicw_1": "Whisker of the Coil Beast",
    "ef_drop_inkbiter_1": "Small Ink Blob",
    "ef_drop_inklion_1": "Edict Jade Orb",
    "ef_drop_inkkirin_1": "Calamity-Easing Dew",
    "ef_drop_klcreatures_1": "Shadow-Beast Lodestone",
    "ef_drop_agmelee_1": "Hard Scentstone",
    "ef_drop_agrange_1": "High-Energy Scentstone",
    "ef_drop_agfly_1": "Hollow Scentstone",
    "ef_drop_hsmob_1": "Fresh Bamboo Shoot",
    "ef_plant_grass_spmushroom_1": "Talkative Mushroom",
    "ef_drop_babyents_1": "Tender Moss",
    "ef_drop_hsmino_1": "Clear-Wave Bamboo Bell",
    "ef_drop_slwood_1": "Insect-Horn Twig",
    "ef_drop_mushro_1": "Prismatic Fungus Block",
    "ef_plant_moss_1": "Buckwheat Flower",
    "ef_plant_moss_2": "Citrus Fruit",
    "ef_plant_moss_3": "Sandleaf",
    "ef_plant_bbflower_1": "Ketone Shrub",
    "ef_plant_grass_1": "Brocade Grass",
    "ef_plant_grass_2": "Bud Needle",
    "ef_plant_sp_1": "Grey Reed Wheat",
    "ef_plant_sp_2": "Bitterleaf Pepper",
    "ef_plant_sp_3": "Jade Leaf Ginseng",
    "ef_plant_sp_4": "Goldstone Rice",
    "ef_plant_moss_spc_1": "Firelit Buckwheat Flower",
    "ef_plant_moss_spc_2": "Dusksilver Citrus",
    "ef_plant_grass_spc_1": "Fluffbrocade Grass",
    "ef_plant_grass_spc_2": "Thornbud Needle",
    "ef_copper_ore": "Red Copper Ore",
    "ef_liquid_acid": "Deposited Acid",
    "ef_gas_inert": "Inert Gas",
    "ef_gas_xiranite": "Xirang Gas",
    "ef_corp_potato_1": "Flat Potato",
    "ef_corp_tomato_1": "Eggfruit",
    "ef_corp_cabbage_1": "Green Cabbage",
    "ef_corp_sugarcane_1": "Crispcane",
    "ef_corp_bean_1": "Ball Bean",
    "ef_corp_mushroom_1": "Multi-Taste Mushroom",
    "ef_corp_strawberry_1": "Greenleaf Berry",
    "ef_corp_whitegourd_1": "White Gourd",
    "ef_corp_canolaflower_1": "Seed-Oil Flower",
    "ef_plant_moss_seed_1": "Buckwheat Flower Seed",
    "ef_plant_moss_seed_2": "Citrus Seed",
    "ef_plant_moss_seed_3": "Sandleaf Seed",
    "ef_plant_bbflower_seed_1": "Ketone Tree Seed",
    "ef_plant_grass_seed_1": "Brocade Grass Seed",
    "ef_plant_grass_seed_2": "Bud Needle Seed",
    "ef_plant_sp_seed_1": "Grey Reed Wheat Seed",
    "ef_plant_sp_seed_2": "Bitterleaf Pepper Seed",
    "ef_plant_sp_seed_3": "Jade Leaf Ginseng Seed",
    "ef_plant_sp_seed_4": "Goldstone Rice Seed",
    "ef_corp_potato_seed_1": "Flat Potato Tuber",
    "ef_corp_tomato_seed_1": "Eggfruit Seed",
    "ef_corp_cabbage_seed_1": "Green Cabbage Seed",
    "ef_corp_sugarcane_seed_1": "Crispcane Seed",
    "ef_corp_bean_seed_1": "Ball Bean Seed",
    "ef_corp_mushroom_seed_1": "Multi-Taste Mushroom Spore",
    "ef_corp_strawberry_seed_1": "Greenleaf Berry Seed",
    "ef_corp_whitegourd_seed_1": "White Gourd Seed",
    "ef_corp_canolaflower_seed_1": "Seed-Oil Flower Seed",
    "ef_byproduct_potato_1": "Flat Potato Leaf",
    "ef_byproduct_bean_1": "Ball Bean Shell",
    "ef_carbon_powder": "Carbon Powder",
    "ef_crystal_powder": "Crystal Shell Powder",
    "ef_plant_moss_powder_3": "Sandleaf Powder",
    "ef_plant_bbflower_powder_1": "Ketone Shrub Powder",
    "ef_plant_moss_powder_1": "Buckwheat Flower Powder",
    "ef_plant_moss_powder_2": "Citrus Powder",
    "ef_plant_grass_powder_1": "Brocade Grass Powder",
    "ef_plant_grass_powder_2": "Bud Needle Powder",
    "ef_copper_powder": "Red Copper Powder",
    "ef_originium_enr_powder": "Dense Originium Powder",
    "ef_carbon_enr_powder": "Dense Carbon Powder",
    "ef_crystal_enr_powder": "Dense Crystal Powder",
    "ef_iron_enr_powder": "Dense Blue Iron Powder",
    "ef_quartz_enr_powder": "High Crystal Powder",
    "ef_plant_moss_enr_powder_1": "Fine-Milled Buckwheat Powder",
    "ef_plant_moss_enr_powder_2": "Fine-Milled Citrus Powder",
    "ef_byproduct_potato_moss_1": "Flat Potato Leaf Powder",
    "ef_byproduct_bean_moss_1": "Ball Bean Shell Powder",
    "ef_plant_grass_spc_powder_1": "Fluffbrocade Grass Powder",
    "ef_plant_grass_spc_powder_2": "Thornbud Needle Powder",
    "ef_ingredient_flour_1": "Flour",
    "ef_carbon_mtl": "Carbon Block",
    "ef_copper_nugget": "Red Copper Ingot",
    "ef_carbon_enr": "Stable Carbon Block",
    "ef_crystal_enr": "Compact Crystal",
    "ef_quartz_enr": "High Crystal Fiber",
    "ef_iron_enr": "Steel Ingot",
    "ef_copper_enr": "Ember Copper Ingot",
    "ef_xiranite_powder": "Xirang",
    "ef_xiranite_poly": "Soil Crystal",
    "ef_copper_enr2": "Scorch Copper Ingot",
    "ef_copper_ming": "Bright Red Copper",
    "ef_copper_hui": "Dim Red Copper",
    "ef_copper_enr_heng": "Balance Copper",
    "ef_copper_bright": "Brilliant Copper",
    "ef_xiranite_enr_powder": "Heavy Xirang",
    "ef_xiranite_ming": "Bright Xirang",
    "ef_xiranite_hui": "Dim Xirang",
    "ef_xiranite_enr_heng": "Balance Xirang",
    "ef_xiranite_lowpoly": "Light Soil Crystal",
    "ef_muck_xiranite_1": "Puff Pop",
    "ef_muck_xiranite_2": "Turbo Puff Pop",
    "ef_muck_xiranite_3": "Premium Puff Pop",
    "ef_gas_acid": "Acid Gas",
    "ef_gas_water": "Steam",
    "ef_gas_xiranite_enr": "Heavy Xirang Gas",
    "ef_gas_copper": "Gaseous Red Copper",
    "ef_gas_copper_enr": "Gaseous Ember Copper",
    "ef_gas_copper_enr2": "Gaseous Scorch Copper",
    "ef_gas_copper_enr_heng": "Gaseous Balance Copper",
    "ef_gas_xiranite_enr_heng": "Gaseous Balance Xirang",
    "ef_gas_copper_bright_turbid": "Turbid Brilliant Copper Gas",
    "ef_gas_copper_bright_clear": "Clear Brilliant Copper Gas",
    "ef_liquid_plant_grass_1": "Brocade Grass Solution",
    "ef_liquid_plant_grass_2": "Bud Needle Solution",
    "ef_liquid_xiranite": "Liquefied Xirang",
    "ef_liquid_xiranite_enr": "Liquefied Heavy Xirang",
    "ef_liquid_xiranite_poly": "Soil Crystal Waste Fluid",
    "ef_liquid_xiranite_lowpoly": "Inert Soil Crystal Waste Fluid",
    "ef_liquid_copper": "Red Copper Solution",
    "ef_liquid_copper_enr": "Ember Copper Solution",
    "ef_liquid_sewage": "Wastewater",
    "ef_glass_bottle": "Amethyst Bottle",
    "ef_iron_bottle": "Blue Iron Bottle",
    "ef_glass_enr_bottle": "High Crystal Bottle",
    "ef_iron_enr_bottle": "Steel Bottle",
    "ef_copper_bottle": "Red Copper Bottle",
    "ef_copper_enr_bottle": "Ember Copper Bottle",
    "ef_copper_jar": "Red Copper Pressure Tank",
    "ef_glass_enr_cmpt": "High Crystal Part",
    "ef_iron_enr_cmpt": "Steel Part",
    "ef_copper_cmpt": "Red Copper Part",
    "ef_copper_enr_cmpt": "Ember Copper Part",
    "ef_copper_enr2_cmpt": "Scorch Copper Part",
    "ef_copper_ming_cmpt": "Bright Red Copper Part",
    "ef_copper_hui_cmpt": "Dim Red Copper Part",
    "ef_copper_bright_cmpt": "Brilliant Copper Part",
    "ef_filter_core": "Separation Core",
    "ef_copper_xiranite_ming": "Copper-Sealed Bright Soil Cell",
    "ef_copper_xiranite_hui": "Copper-Sealed Heavy Assembly",
    "ef_copper_bright_cube": "Brilliant Copper Energy Cell",
    "ef_equip_script_1": "Amethyst Equipment Component",
    "ef_equip_script_2": "Blue Iron Equipment Component",
    "ef_equip_script_3": "High Crystal Equipment Component",
    "ef_equip_script_4": "Xirang Equipment Component",
    "ef_equip_script_4_1": "Red Copper Equipment Component",
    "ef_equip_script_4_2": "Ember Copper Equipment Component",
    "ef_equip_script_4_3": "Scorch Copper Equipment Component",
    "ef_food_bottled_rec_hp_1": "Buckwheat Heal Capsule",
    "ef_food_bottled_rec_hp_2": "Fine Buckwheat Heal Capsule",
    "ef_food_bottled_rec_hp_3": "Select Buckwheat Heal Capsule",
    "ef_food_bottled_food_1": "Citrus Can",
    "ef_food_bottled_food_2": "Fine Citrus Can",
    "ef_food_bottled_food_3": "Select Citrus Can",
    "ef_food_bottled_food_4": "Brocade Soft Drink",
    "ef_food_bottled_food_5": "Fine Brocade Soft Drink",
    "ef_food_bottled_rec_hp_4": "Bud Needle Injection",
    "ef_food_bottled_rec_hp_5": "Fine Bud Needle Injection",
    "ef_bottled_flower1spc_1": "Small Buckwheat Restorative Tablet",
    "ef_bottled_flower1spc_2": "Large Buckwheat Restorative Tablet",
    "ef_bottled_flower1spc_3": "Select Buckwheat Restorative Tablet",
    "ef_bottled_flower2spc_1": "Small Citrus Tonic",
    "ef_bottled_flower2spc_2": "Large Citrus Tonic",
    "ef_bottled_flower2spc_3": "Select Citrus Tonic",
    "ef_bottled_grass1spc_1": "Brocade Herbal Tea",
    "ef_bottled_grass1spc_2": "Bowl of Brocade Herbal Tea",
    "ef_bottled_grass2spc_1": "Bud Needle Spray",
    "ef_bottled_grass2spc_2": "Large Bud Needle Spray",
    "ef_plant_moss_spc_powder_1": "Buckwheat Remedy Powder",
    "ef_proc_bomb_1": "Industrial Explosive",
    "ef_bottled_insec1_1": "Carved Technique Bottle",
    "ef_bottled_insec2_1": "Attuned Technique Bottle",
    "ef_bottled_moss_1_2_1": "Confusion Potion",
    "ef_ingredient_paprika_1": "Paprika",
    "ef_ingredient_starch_1": "Starch",
    "ef_ingredient_sugar_1": "Sugar",
    "ef_ingredient_oil_1": "Rapeseed Oil",
    "ef_ingredient_130spice": "Hundred-Thirty Spice",
    "ef_ranch_fodder_1": "Satiety Feed",
    "ef_ranch_fodder_2": "Dual-Effect Satiety Feed",
    "ef_research_data_basic": "Industrial Data (Basic)",
    "ef_research_data_advanced": "Industrial Data (Advanced)",
    "ef_research_data_precision": "Industrial Data (Precision)",
    "ef_drop_lbmob_1": "Grass Seed Dry Powder",
    "ef_drop_lbshamman_1": "Cartilage Fragments",
    "ef_drop_ethillu_1": "Echo Dust",
    "ef_drop_jzmonk_1": "Century Tangerine Peel",
    "ef_drop_mushbug_1": "King-Fungus Dust",
    "ef_drop_klbuds_1": "Afterimage Dewdrop",
    "ef_drop_lbshield_1": "Bitter Wheat Flour",
    "ef_bottled_insec1_2": "Carved Iron Bottle",
    "ef_bottled_insec2_2": "Attuned Iron Bottle",
    "ef_plant_moss_spc_powder_2": "Citrus Tonic",
}

# 灌装容器：同一中文名对应多个物品（空瓶/满瓶同名），按名映射即可。
FILLED_BOTTLE_NAMES = {
    "ef_fbottle_glass_water": "Amethyst Bottle",
    "ef_fbottle_glass_grass_1": "Amethyst Bottle",
    "ef_fbottle_glass_grass_2": "Amethyst Bottle",
    "ef_fbottle_glass_xiranite": "Amethyst Bottle",
    "ef_fbottle_iron_water": "Blue Iron Bottle",
    "ef_fbottle_iron_grass_1": "Blue Iron Bottle",
    "ef_fbottle_iron_grass_2": "Blue Iron Bottle",
    "ef_fbottle_iron_xiranite": "Blue Iron Bottle",
    "ef_fbottle_glassenr_water": "High Crystal Bottle",
    "ef_fbottle_glassenr_grass_1": "High Crystal Bottle",
    "ef_fbottle_glassenr_grass_2": "High Crystal Bottle",
    "ef_fbottle_glassenr_xiranite": "High Crystal Bottle",
    "ef_fbottle_ironenr_water": "Steel Bottle",
    "ef_fbottle_ironenr_grass_1": "Steel Bottle",
    "ef_fbottle_ironenr_grass_2": "Steel Bottle",
    "ef_fbottle_ironenr_xiranite": "Steel Bottle",
    "ef_fbottle_copper_water": "Red Copper Bottle",
    "ef_fbottle_copper_grass_1": "Red Copper Bottle",
    "ef_fbottle_copper_grass_2": "Red Copper Bottle",
    "ef_fbottle_copper_xiranite": "Red Copper Bottle",
    "ef_fbottle_copperenr_water": "Ember Copper Bottle",
    "ef_fbottle_copperenr_grass_1": "Ember Copper Bottle",
    "ef_fbottle_copperenr_grass_2": "Ember Copper Bottle",
    "ef_fbottle_copperenr_xiranite": "Ember Copper Bottle",
}
ITEM_NAMES.update(FILLED_BOTTLE_NAMES)

BUILDING_NAMES = {
    "ef_core": "Protocol Core",
    "ef_secondary_core": "Sub-Core",
    "ef_heatpool": "Thermal Pool",
    "ef_relay": "Relay",
    "ef_pole": "Power Pile",
    "ef_gate": "Access Port",
    "ef_smelter": "Smelter",
    "ef_crusher": "Crusher",
    "ef_parts": "Assembler",
    "ef_packager": "Packager",
    "ef_huntian": "Huntian Synthesizer",
    "ef_splitter": "Splitter",
    "ef_pipe_splitter": "Pipe Splitter",
    "ef_loader": "Storage Intake Port",
    "ef_unloader": "Storage Output Port",
    "ef_protocol_box": "Protocol Storage Box",
    "ef_tank": "Liquid Tank",
    "ef_gas_tank": "Gas Tank",
    "ef_udpipe_in": "Buried Pipe Inlet",
    "ef_udpipe_out": "Buried Pipe Outlet",
    "ef_udpipe_in2": "Multi-Port Pipe Inlet",
    "ef_udpipe_out2": "Multi-Port Pipe Outlet",
    "ef_bus_src": "Storage Line Root Pile",
    "ef_bus_seg": "Storage Line Segment",
    "ef_reactor_lg": "Expansion Reaction Pool",
    "ef_purifier": "Purifier",
    "ef_rebuild_port": "Reconstruction Supply Port",
    "ef_relay_x": "Xirang Relay",
    "ef_pole_x": "Xirang Power Pile",
    "ef_shaper": "Shaper",
    "ef_grinder": "Grinder",
    "ef_filler": "Filler",
    "ef_winder": "Equipment Component Machine",
    "ef_seeder": "Seeder",
    "ef_planter": "Planter",
    "ef_xiran_oven": "Tianyou Blast Furnace",
    "ef_conv_lg": "Liquid-Gas Converter",
    "ef_gas_spreader": "Gas Spreader",
    "ef_reactor": "Reaction Pool",
    "ef_dismantler": "Disassembler",
    "ef_research": "Research Station",
    "ef_conv_sg": "Solid-Gas Converter",
    "ef_gas_reactor": "Gas Reaction Furnace",
    "ef_waste": "Waste Processor",
    "ef_balance": "Balance Furnace",
    "ef_magic1": "Bright-Dim Furnace",
    "ef_magic2": "Shadow-Splitting Bright-Dim Furnace",
}

BUILDING_SHORT_NAMES = {
    "核心": "Core",
    "次级核心": "Sub-Core",
    "热能池": "Thermal Pool",
    "中继器": "Relay",
    "供电桩": "Power Pile",
    "接入港": "Access Port",
    "精炼炉": "Smelter",
    "粉碎机": "Crusher",
    "配件机": "Assembler",
    "封装机": "Packager",
    "混天": "Huntian",
    "分流": "Splitter",
    "管分流": "Pipe Splitter",
    "存货口": "Intake",
    "取货口": "Output",
    "协议箱": "Storage Box",
    "储液罐": "Liquid Tank",
    "储气罐": "Gas Tank",
    "暗管入口": "Pipe In",
    "暗管出口": "Pipe Out",
    "多口暗管入口": "Multi In",
    "多口暗管出口": "Multi Out",
    "源桩": "Root Pile",
    "基段": "Segment",
    "扩容池": "Exp. Pool",
    "提纯机": "Purifier",
    "重建端口": "Rebuild Port",
    "息壤中继": "X. Relay",
    "息壤桩": "X. Pile",
}

TECH_NAMES = {
    "ef_t_basic": "Basic Industry · Phase I",
    "ef_t_logistics": "Logistics Sorting",
    "ef_t_parts": "Part Machining",
    "ef_t_pack": "Packaging",
    "ef_t_huntian": "Huntian Synthesis",
    "ef_t_plant": "Planting & Allocation",
    "ef_t_grind": "Grinding",
    "ef_t_fill": "Bottle Filling",
    "ef_t_equip": "Equipment Components",
    "ef_t_power2": "Power · Phase II",
    "ef_t_blueiron": "Blue Iron Industry",
    "ef_t_wuling1": "Wuling Industry · Phase I (Blast Furnace)",
    "ef_t_wuling2": "Wuling Industry · Phase II",
    "ef_t_wuling3": "Wuling Industry · Phase III",
    "ef_t_dismantle": "Disassembly & Recycling",
    "ef_t_gas": "Gas Industry (Toward the Abyss)",
    "ef_t_array": "Array Industry (Bright/Dim · Reconstruction)",
    "ef_t_agri": "Farms & Food",
    "ef_t_module": "Electric Drive Module",
    "ef_t_outpost": "Outpost Bases & Strongholds",
}

CATEGORY_NAMES = {
    "矿物原料": "Mineral Raw Materials",
    "粉末": "Powders",
    "精炼与中间体": "Refined & Intermediates",
    "零件": "Parts",
    "装备原件": "Equipment Components",
    "电池": "Batteries",
    "空容器": "Empty Containers",
    "灌装容器": "Filled Containers",
    "液体": "Liquids",
    "天然液/气": "Natural Liquids & Gases",
    "液体/气体中间体": "Liquid & Gas Intermediates",
    "研究数据": "Research Data",
    "作物变种": "Crop Variants",
    "种子": "Seeds",
    "种植作物": "Farm Crops",
    "生物野获": "Wild Harvests",
    "野采原生植物": "Wild Native Plants",
    "食品工业中间体": "Food Industry Intermediates",
    "药剂/成品": "Medicine & Finished Goods",
    "元件/组件": "Elements & Assemblies",
}

# 只放"不能靠模板推导"的描述；模板型由下方向模式生成。
DESC_EXPLICIT = {
    "谷地最常见的矿物原料，可精炼为晶体外壳或粉碎为源石粉末。":
        "The most common mineral in the valley. Refines into crystal shells or crushes into originium powder.",
    "源矿粉碎而成，电池与多种中间体的基础原料。":
        "Ground from originium ore. A base material for batteries and many intermediates.",
    "塑形工序：2 秒产出瓶，耗电 10 kW。": "Shaping: produces a bottle in 2 s, draws 10 kW.",
    "研磨工序：2 秒产出致密粉末，耗电 50 kW。": "Grinding: produces dense powder in 2 s, draws 50 kW.",
    "灌装工序：药剂/罐头 10s，液体灌装 2s，耗电 20 kW。":
        "Filling: 10 s for medicine and cans, 2 s for liquids; draws 20 kW.",
    "装备原件工序：10 秒产出，耗电 10 kW。": "Equipment components: produced in 10 s, draws 10 kW.",
    "采种工序：2 秒 1 作物 → 2 种子，耗电 10 kW。": "Seeding: 1 crop → 2 seeds in 2 s, draws 10 kW.",
    "种植工序：2 秒产出作物（含液体种植），耗电 20 kW。":
        "Planting: produces a crop in 2 s (liquid planting included), draws 20 kW.",
    "洪炉工序：稳定碳块 + 清水 → 息壤（2s），耗电 50 kW。":
        "Blast furnace: stable carbon block + clear water → Xirang (2 s), draws 50 kW.",
    "液化息壤 → 酸气 + 息壤气（10s），耗电 20 kW。":
        "Liquefied Xirang → acid gas + Xirang gas (10 s), draws 20 kW.",
    "耗酸气维持半径 10 格酸气氛围 +1（10s/次，6/min），耗电 10 kW ⚠️。":
        "Consumes acid gas to sustain an acid atmosphere in a 10-tile radius (+1, 10 s per use, 6/min); draws 10 kW ⚠️.",
    "武陵液体反应工序（R1/R3/R7/R8），耗电 50 kW。":
        "Wuling liquid reaction recipes (R1/R3/R7/R8); draws 50 kW.",
    "拆解满瓶 → 空瓶 + 内容液（M5/M8 接入配方），耗电 20 kW。":
        "Disassembles filled bottles → empty bottle + contents liquid (recipes wired in M5/M8); draws 20 kW.",
    "研究数据生产（基础/进阶/精密），耗电 30 kW。":
        "Produces research data (basic, advanced, precision); draws 30 kW.",
    "固气转化机：息壤气×1 ⇄ 息壤×1（2s ⚠️），1.3 向渊行新增；双向按两条配方实现。耗电 20 kW ⚠️。":
        "Solid-Gas Converter: 1× Xirang gas ⇄ 1× Xirang (2 s ⚠️); added in 1.3 Toward the Abyss, implemented as two one-way recipes. Draws 20 kW ⚠️.",
    "气体反应炉：气体产物（水蒸气 / 重息壤气 / 气态赤铜·赫铜·灼铜·衡铜·衡息壤 / 浊型·清型辉铜气）；配方未公开，整条 P2 占位（⚠️）。耗电 50 kW ⚠️。":
        "Gas Reaction Furnace: gaseous products (steam, heavy Xirang gas, gaseous red/ember/scorch/balance copper, gaseous balance Xirang, turbid and clear brilliant copper gas). Recipes are unpublished; the whole line is a P2 placeholder ⚠️. Draws 50 kW ⚠️.",
    "废料处理机：处理惰性壤晶废液等废液；配方待核（⚠️ P2 占位）。耗电 30 kW ⚠️。":
        "Waste Processor: handles inert soil crystal waste fluid and other waste liquids; recipes pending review (P2 placeholder ⚠️). Draws 30 kW ⚠️.",
    "平衡炉：明晦中和（明状 + 晦状 → 衡铜 / 衡息壤）；配方未公开（⚠️ P2 占位）。耗电 50 kW ⚠️。":
        "Balance Furnace: neutralizes bright and dim states (bright + dim → balance copper / balance Xirang). Recipes are unpublished (P2 placeholder ⚠️). Draws 50 kW ⚠️.",
    "明晦炉：阵列线（息壤气激活）明状产物；配方未公开（⚠️ P2 占位）。耗电 50 kW ⚠️。":
        "Bright-Dim Furnace: produces bright-state outputs on the array line (activated by Xirang gas). Recipes are unpublished (P2 placeholder ⚠️). Draws 50 kW ⚠️.",
    "分影明晦炉：生成 2 个指定阵列设备（1.5「明晦分影」）；配方未公开（⚠️ P2 占位）。耗电 50 kW ⚠️。":
        "Shadow-Splitting Bright-Dim Furnace: produces 2 specified array devices (1.5 \"Bright-Dim Shadow Split\"). Recipes are unpublished (P2 placeholder ⚠️). Draws 50 kW ⚠️.",
    "初始即可采集的原生植物。": "A native plant that can be harvested from the start.",
    "武陵野外可采的原生植物。": "A native plant that can be harvested in the wilds of Wuling.",
    "武陵野外可采的原生植物，食品主原料。": "A native plant harvested in the wilds of Wuling. A primary food ingredient.",
    "武陵野外可采的菌类。": "A fungus that can be harvested in the wilds of Wuling.",
    "谷地常见作物；也可在区域图野采点采集。": "A common valley crop, also harvestable at wild nodes on the region map.",
    "武陵作物（需武陵工业·一期）。": "A Wuling crop (requires Wuling Industry · Phase I).",
    "柑实的稀有变种。": "A rare variant of the citrus fruit.",
    "芽针的稀有变种。": "A rare variant of the bud needle.",
    "荞花的稀有变种。": "A rare variant of the buckwheat flower.",
    "锦草的稀有变种。": "A rare variant of the brocade grass.",
    "野生牙兽的常见掉落，可作为食品原料。": "A common drop from wild fang beasts, usable as a food ingredient.",
    "谷地基础电池，可作热能池燃料（220 kW）。": "A basic valley battery, usable as thermal pool fuel (220 kW).",
    "谷地中级电池，可作热能池燃料（420 kW）。": "A mid-tier valley battery, usable as thermal pool fuel (420 kW).",
    "谷地高级电池，可作热能池燃料（1100 kW）。": "An advanced valley battery, usable as thermal pool fuel (1100 kW).",
    "武陵线基础电池，可作热能池燃料（1600 kW）。": "A basic Wuling battery, usable as thermal pool fuel (1600 kW).",
    "武陵线中级电池（数值占位）。": "A mid-tier Wuling battery (values provisional).",
    "武陵线高级电池（数值占位）。": "An advanced Wuling battery (values provisional).",
    "直接送入出资基地仓库的基础研究数据，用于工业计划研究。":
        "Basic research data delivered straight to the funding base's warehouse, used for industrial planning.",
    "调度券兑换的少量原料：铁零件 ×10 送入出资基地仓库。":
        "A small batch of raw materials redeemed with dispatch vouchers: 10 iron parts delivered to the funding base.",
    "调度券兑换的电驱模块：记录为已拥有，供区域采集站与设备开启电驱（+50% 产出、耗电 ×2）。":
        "An electric drive module redeemed with dispatch vouchers. Recorded as owned; lets region harvesters and equipment run on electric drive (+50% output, ×2 power draw).",
    "区域图清水泉抽取的天然液体，经接入港送入基地。":
        "Natural liquid drawn from clear-water springs on the region map, delivered to the base through an access port.",
    "墨影兽群的野获（P2 预留）。": "Wild harvest from ink-shade beast herds (reserved for P2).",
    "异香兽群的野获（P2 预留）。": "Wild harvest from strange-scent beast herds (reserved for P2).",
    "山麓角兽群的野获。": "Wild harvest from foothill horned beast herds.",
    "山麓角兽群的常见野获。": "A common wild harvest from foothill horned beast herds.",
    "山麓角兽群的稀有野获。": "A rare wild harvest from foothill horned beast herds.",
    "浅湾水栖群落的野获。": "Wild harvest from shallow-bay aquatic colonies.",
    "浅湾水栖群落的常见野获。": "A common wild harvest from shallow-bay aquatic colonies.",
    "浅湾水栖群落的稀有野获。": "A rare wild harvest from shallow-bay aquatic colonies.",
    "虫鸣湿地的野获。": "Wild harvest from the insect-song wetlands.",
    "虫鸣湿地的常见野获。": "A common wild harvest from the insect-song wetlands.",
    "虫鸣湿地采集的野外小虫，简易制作原料。":
        "A small wild insect gathered in the insect-song wetlands. A simple crafting ingredient.",
    "牙兽群栖地的野获（归属占位，待校对）。":
        "Wild harvest from fang beast habitats (attribution provisional, pending review).",
    "牙兽群栖地的稀有野获（归属占位，待校对）。":
        "A rare wild harvest from fang beast habitats (attribution provisional, pending review).",
    "地区建设满级，订单批量最大。": "Region development is maxed out; order batches are at their largest.",
    "地区等级 2 解锁：多开 1 个前哨基地槽位（最多 3 个基地槽位）。":
        "Unlocked at region level 2: one extra outpost base slot (up to 3 base slots).",
    "高阶订单批量更大，调度券收益更高。": "Higher-tier orders come in larger batches and pay more dispatch vouchers.",
    "据点初建：主基地槽位可用，订单为初级工业品。":
        "Freshly founded stronghold: the main base slot is available and orders are entry-level industrial goods.",
    "解锁前哨一号基座槽位与「前哨基地基座」货架。":
        "Unlocks the Outpost Base I pedestal slot and the Outpost Base Pedestal shelf.",
    "解锁前哨二号基座槽位，订单需求提高。":
        "Unlocks the Outpost Base II pedestal slot and raises order requirements.",
    "仅输电：连线半径 100 格，范围内电力节点自动成网。":
        "Power only: 100-tile link radius; power nodes inside it join the grid automatically.",
    "无线供电：覆盖半径 12 格，连线半径 50 格。": "Wireless power: 12-tile coverage radius, 50-tile link radius.",
    "基地中枢：发电 200 kW，无线覆盖 24 格，连线半径 100 格；周围 70×70 格为集成核心区域（可建造辖区）。":
        "Base nexus: generates 200 kW, 24-tile wireless coverage, 100-tile link radius. The surrounding 70×70 tiles form the integrated core area (a buildable claim).",
    "在画布任意位置新增一片 70×70 格可建造辖区；发电 100 kW（占位），同一基地最多 2 座。":
        "Adds a 70×70 buildable claim anywhere on the canvas; generates 100 kW (provisional). Up to 2 per base.",
    "按本电网需求烧燃料出力：源矿 50 kW，电池 220/420/1100/1600 kW（§4.7 表 11）；连线半径 100 格。":
        "Burns fuel to match grid demand: originium ore 50 kW, batteries 220/420/1100/1600 kW (§4.7 Table 11). 100-tile link radius.",
    "粉碎工序：2 秒产出粉末，耗电 5 kW。": "Crushing: produces powder in 2 s, draws 5 kW.",
    "精炼工序：2 秒 1:1 产出（30/min），耗电 5 kW。": "Refining: 1:1 output in 2 s (30/min), draws 5 kW.",
    "零件工序：2 秒 1:1 产出，耗电 20 kW。": "Part machining: 1:1 output in 2 s, draws 20 kW.",
    "封装工序：10 秒产出电池，耗电 20 kW。": "Packaging: produces a battery in 10 s, draws 20 kW.",
    "1 入 3 出：均分（balanced）或优先（priority）分配物品；不新建汇流器实体。":
        "1 in, 3 out: distributes items in balanced or priority mode; creates no merger entity.",
    "流体版分流器（1 入 3 出），只接受液体/气体；均分或优先。":
        "Fluid splitter (1 in, 3 out). Accepts liquids and gases only; balanced or priority.",
    "储气罐：缓冲气体（运行时按 fluid 走管道），输入口/输出口各 1，容量 200 单位 ⚠️。":
        "Gas tank: buffers gas (routed as fluid at runtime). One input and one output, 200-unit capacity ⚠️.",
    "储液罐：缓冲液体，输入口/输出口各 1，容量 200 单位 ⚠️（复用上游存储建筑思路）。":
        "Liquid tank: buffers liquids. One input and one output, 200-unit capacity ⚠️ (reuses the upstream storage-building approach).",
    "协议储存箱（1×1，5 kW）：与核心仓库双向传输，可跨距离，上限 30/min/箱 ⚠️。":
        "Protocol storage box (1×1, 5 kW): two-way transfer with the core warehouse across distance, capped at 30/min per box ⚠️.",
    "仓库取货口：从核心仓库取货送上传送带（§4.5，过滤 + 速率上限 30/min ⚠️）；只能贴在存取线基段旁。":
        "Storage output port: pulls items from the core warehouse onto belts (§4.5, filtered, 30/min cap ⚠️). Must be placed beside a storage line segment.",
    "仓库存货口：把传送带送来的物品写进核心仓库（§4.5，过滤 + 速率上限 30/min ⚠️）；只能贴在存取线基段旁。":
        "Storage intake port: writes belt-delivered items into the core warehouse (§4.5, filtered, 30/min cap ⚠️). Must be placed beside a storage line segment.",
    "仓库存取线源桩：每个基地 1 座，向基段延伸；存货口/取货口只能贴在基段旁（不建独立网络）。":
        "Storage line root pile: one per base, extending into segments. Intake and output ports attach only to segments (no standalone network).",
    "仓库存取线基段：可延伸的线形端口区，存货口/取货口贴靠其旁。":
        "Storage line segment: an extendable linear port zone that intake and output ports attach to.",
    "区域图物流干线的基地端：入港缓冲 4 槽×50（4 个输出口可接传送带拉货），出港缓冲 1 槽 ≤50（用传送带送入，供基地↔基地干线调拨）；删除前需先解绑链接。":
        "Base end of a region-map logistics trunk: inbound buffer of 4 slots × 50 (4 outputs can feed belts), outbound buffer of 1 slot ≤ 50 (belt-fed, for base-to-base trunk transfers). Unlink before removing.",
    "暗管入口：与暗管出口成对，直线 ≤300 格 ⚠️；流体管线出入口，不占用电网。":
        "Buried pipe inlet: pairs with an outlet up to 300 tiles away ⚠️. A fluid pipeline endpoint that draws no power.",
    "暗管出口：与暗管入口成对，直线 ≤300 格 ⚠️。": "Buried pipe outlet: pairs with an inlet up to 300 tiles away ⚠️.",
    "多口暗管入口：一进多出端点的入口侧（§4.5，P1）。":
        "Multi-port buried pipe inlet: the inlet side of a one-in, many-out endpoint (§4.5, P1).",
    "多口暗管出口：多进一出端点的出口侧（§4.5，P1）。":
        "Multi-port buried pipe outlet: the outlet side of a many-in, one-out endpoint (§4.5, P1).",
    "息壤中继器：自动连接 80 格内的息壤电力设备并小范围供电（连线 80 格 / 覆盖 8 格 ⚠️ 近似）。":
        "Xirang relay: automatically links Xirang power devices within 80 tiles and supplies a small area (80-tile link / 8-tile coverage, approximate ⚠️).",
    "息壤供电桩：自动连接 80 格内协议核心 / 息壤中继器，并覆盖 30 格内的息壤供电桩与设备（覆盖 30 格 ⚠️ 近似为 12 格）。":
        "Xirang power pile: automatically links to protocol cores and Xirang relays within 80 tiles, and covers Xirang piles and devices within 30 tiles (30-tile coverage approximated as 12 tiles ⚠️).",
    "扩容反应池：与反应池共用表 10 反应配方（30/min 节奏）；并发配方数 / 端口（默认 2 并行、6 入 4 出）与耗电 50 kW 均为 ⚠️ 占位。":
        "Expansion reaction pool: shares Table 10 reaction recipes with the reaction pool (30/min cadence). Concurrent recipes, ports (2 parallel, 6 in / 4 out by default), and the 50 kW draw are all provisional ⚠️.",
    "提纯机：赤铜溶液×4 → 赫铜溶液×1 + 沉积酸×1（2s，30/min 节奏 ✅）；只做提纯配方；耗电 50 kW ⚠️ 占位。":
        "Purifier: 4× red copper solution → 1× ember copper solution + 1× deposited acid (2 s, 30/min cadence ✅). Runs purification recipes only; the 50 kW draw is provisional ⚠️.",
    "杂项配方域唯一生产设备：4 通用输入 + 1 输出，仅做简易制作类配方（药品 / 食品 / 简易粉末），统一 2 秒/批 ⚠️。":
        "The only producer for the miscellaneous recipe domain: 4 generic inputs and 1 output, running simple crafting recipes only (medicine, food, simple powders), 2 s per batch ⚠️.",
    "重建供应端口：吞重建物资（铜封明壤元件 / 赤铜耐压罐 / 分离芯 / 息壤气灌装等）→ 建设值（1.5「重建供应」）；配方与建设值换算 ⚠️ P2 占位。":
        "Reconstruction supply port: consumes reconstruction goods (copper-sealed bright soil cells, red copper pressure tanks, separation cores, filled Xirang gas, etc.) into construction value (1.5 \"reconstruction supply\"). Recipe and value conversion are P2 placeholders ⚠️.",
}


# eforge 自有界面文案（上游词典没有，英文模式下会露中文）。
EFORGE_UI_EN = {
    "集成工造": "Eforge",
    "进入集成工造": "Enter Eforge",
    "集成工造开局模块": "Eforge Start Module",
    "集成工造》是一款独立工厂游戏（网页版 / Windows 桌面版）":
        "Eforge is a standalone factory game (web and Windows desktop)",
    "区域图是有限的二维资源链接图（128×80 格），基地画布无限大小。先在区域图建采集站并接回基地，再在基地画布用接入港卸货、合成与供电":
        "The region map is a finite 2D resource-link grid (128×80). Build harvesters there and link them back to a base, then unload, craft, and power everything on the base canvas, which has no size limit.",
    "基地槽位见基地切换面板；区域资源在区域图上直接采集":
        "Base slots live in the base switcher panel; region resources are harvested directly on the region map.",
    "区域资源在区域图上直接采集": "Region resources are harvested directly on the region map.",
    "工业计划（M4）：按「基础工业 / 武陵工业 / 拓展」分组折叠，成本库存读研究数据/科技成本物品":
        "Industrial plan (M4): grouped under Basic Industry, Wuling Industry, and Expansion. Cost stock is read from research data and technology cost items.",
    "开局：主基地 · 200 kW 协议核心": "Start: main base · 200 kW protocol core",
    "无限资源矿脉": "Infinite resource vein",
    "有限资源矿脉": "Finite resource vein",
    "未解锁 · 需前哨基地": "Locked · requires an outpost base",
    "解锁前哨基地后可切换": "Unlock an outpost base to switch",
    "资源矿脉": "Resource vein",
    "研究数据（基础 / 进阶 / 精密": "Research Data (Basic / Advanced / Precision",
    "采矿机需要部署在固体资源矿脉上": "Miners must be placed on solid resource veins.",
    "下科研模式始终接受全部研究数据：未选科技（或当前科技不需要某档）时也保留输入口，允许预先投料":
        "Research mode always accepts all research data: input slots stay open even with no technology selected (or when the current one does not need that tier), so you can pre-load materials.",
    "集成工造不包含上游教程；玩法说明见主菜单项目介绍与资料库「科研与机制":
        "Eforge does not include the upstream tutorial. See the main menu project intro and the Codex's Research & Mechanics section for gameplay notes",
    "集成工造不包含主线任务中心": "Eforge does not include the campaign task center",
    "集成工造不包含全星系空间站": "Eforge does not include the system-wide space station",
    "集成工造不包含建筑制造中心": "Eforge does not include the construction center",
    "集成工造不包含戴森工程": "Eforge does not include Dyson engineering",
    "集成工造不包含星球殖民": "Eforge does not include planet colonization",
    "集成工造不包含银河账户与排行榜": "Eforge does not include galactic accounts or leaderboards",
    "集成工造不包含": "Eforge does not include ",
    "科研与机制": "Research & Mechanics",
    "资料库": "Codex",
}

REGION_TERMS = {
    "谷地": "Valley",
    "武陵": "Wuling",
    "向渊行": "Toward the Abyss",
    "明晦": "Bright & Dim",
    "重建": "Reconstruction",
    "息壤气泉": "Xirang Gas Spring",
    "惰气泉": "Inert Gas Spring",
    "清水泉": "Clear-Water Spring",
    "沉积酸泉": "Deposited Acid Spring",
    "地热口": "Geothermal Vent",
    "源矿点": "Originium Node",
    "紫晶矿点": "Amethyst Node",
    "蓝铁矿点": "Blue Iron Node",
    "赤铜矿点": "Red Copper Node",
    "商路": "Trade Route",
    "矿点": "Ore Node",
}


# ── 描述模板：覆盖「X系原料」「X粉碎而成」这类可推导的文案 ──
def desc_by_pattern(text, state):
    products = {"精炼为": None}
    m = re.match(r"^(.+?)系原料，精炼为(.+?)。$", text)
    if m:
        family, product = m.group(1), m.group(2)
        fam_en = state["names"].get(family, family)
        prod_en = state["names"].get(product, product)
        return f"{fam_en}-family material, refined into {prod_en.lower()}."
    m = re.match(r"^(.+?)粉碎而成。$", text)
    if m:
        src = m.group(1)
        return f"Ground from {state['names'].get(src, src).lower()}."
    m = re.match(r"^(.+?)精炼产物。$", text)
    if m:
        src = m.group(1)
        return f"A refined product of {state['names'].get(src, src).lower()}."
    m = re.match(r"^(.+?)精炼产物，(.+?)的原料。$", text)
    if m:
        src, user = m.group(1), m.group(2)
        return f"A refined product of {state['names'].get(src, src).lower()}, used by {state['names'].get(user, user).lower()}s."
    m = re.match(r"^(.+?)加工成的零件。$", text)
    if m:
        src = m.group(1)
        return f"A part machined from {state['names'].get(src, src).lower()}."
    return None


ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "src" / "eforge" / "content"
OUT = ROOT / "src" / "i18n" / "eforgeEnglish.ts"

TUPLES = re.compile(r'\["(ef_[a-z0-9_]+)",\s*"([^"]+)",[^\]]*?,\s*"([^"]*[。][^"]*)"\]')


def parse_blocks(path):
    """多行对象写法：以 `id: "..."` 为锚点，向后截到下一个 id 之前。"""
    text = path.read_text(encoding="utf-8")
    matches = list(re.finditer("\\bid:\\s*\"([^\"]+)\"", text))
    out = []
    for index, match in enumerate(matches):
        start = match.start()
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        block = text[start:end]

        def field(name, _block=block):
            found = re.search(r"\b" + name + r':\s*"([^"]*)"', _block)
            return found.group(1) if found else None

        candidate = {
            "id": match.group(1),
            "name": field("name"),
            "shortName": field("shortName"),
            "description": field("description"),
            "category": field("category"),
        }
        if candidate["name"]:
            out.append(candidate)
    return out


def parse_tuple_buildings(path):
    """紧凑元组写法：["ef_id","中文名",...,"描述"]，简称等于中文名。"""
    text = path.read_text(encoding="utf-8")
    return [
        {"id": m.group(1), "name": m.group(2), "shortName": m.group(2),
         "description": m.group(3), "category": None}
        for m in TUPLES.finditer(text)
    ]


def ts_literal(value):
    return json.dumps(value, ensure_ascii=False)


def emit_map(name, mapping, comment):
    lines = [f"const {name}: Record<string, string> = {{"]
    for k, v in mapping.items():
        lines.append(f"  {ts_literal(k)}: {ts_literal(v)},")
    lines.append("};")
    return f"/** {comment} */\n" + "\n".join(lines)


def main():
    data = {
        "items": parse_blocks(CONTENT / "items.ts"),
        "buildings": parse_blocks(CONTENT / "buildings.ts") + parse_tuple_buildings(CONTENT / "buildings.ts"),
        "technologies": parse_blocks(CONTENT / "technologies.ts"),
    }
    items = data["items"]
    buildings = data["buildings"]
    techs = data["technologies"]

    # 中文名 → 英文名，供描述模板反查
    names = {}
    for it in items:
        if it["name"] in names:
            continue
        en = ITEM_NAMES.get(it["id"])
        if en:
            names[it["name"]] = en
    for b in buildings:
        if b["name"] not in names and BUILDING_NAMES.get(b["id"]):
            names[b["name"]] = BUILDING_NAMES[b["id"]]
    for t in techs:
        if t["name"] not in names and TECH_NAMES.get(t["id"]):
            names[t["name"]] = TECH_NAMES[t["id"]]
    names.update(REGION_TERMS)

    state = {"names": names}

    # 收集实际描述
    descs = []
    for group in (items, buildings):
        for x in group:
            if x.get("description"):
                descs.append(x["description"])
    descs = list(dict.fromkeys(descs))

    desc_map = {}
    unresolved = []
    for d in descs:
        if d in DESC_EXPLICIT:
            desc_map[d] = DESC_EXPLICIT[d]
            continue
        guess = desc_by_pattern(d, state)
        if guess:
            desc_map[d] = guess
        else:
            unresolved.append(d)

    # 覆盖率自检
    missing_items = [it["id"] for it in items if not ITEM_NAMES.get(it["id"])]
    missing_buildings = [b["id"] for b in buildings if not BUILDING_NAMES.get(b["id"])]
    missing_techs = [t["id"] for t in techs if not TECH_NAMES.get(t["id"])]

    print(f"items {len(items)} missing {len(missing_items)}: {missing_items}")
    print(f"buildings {len(buildings)} missing {len(missing_buildings)}: {missing_buildings}")
    print(f"techs {len(techs)} missing {len(missing_techs)}: {missing_techs}")
    print(f"descs {len(descs)} translated {len(desc_map)} unresolved {len(unresolved)}")
    for u in unresolved:
        print("  UNRESOLVED:", u)

    body = "\n\n".join([
        emit_map("ITEM_NAMES_EN", ITEM_NAMES, "物品英文名（按 id）。"),
        emit_map("BUILDING_NAMES_EN", BUILDING_NAMES, "建筑英文名（按 id）。"),
        emit_map("BUILDING_SHORT_NAMES_EN", BUILDING_SHORT_NAMES, "建筑简称（按中文简称键控，用于紧凑卡片）。"),
        emit_map("TECHNOLOGY_NAMES_EN", TECH_NAMES, "科技英文名（按 id）。"),
        emit_map("CATEGORY_NAMES_EN", CATEGORY_NAMES, "物品/建筑分类英文名。"),
        emit_map("DESCRIPTION_NAMES_EN", desc_map, "内容条目描述（按中文原文键控，描述不随 id 寻址）。"),
        emit_map("REGION_TERMS_EN", REGION_TERMS, "区域图/星球档案专有名词。"),
        emit_map("EFORGE_UI_EN", EFORGE_UI_EN, "eforge 自有界面文案（上游词典没有的）。"),
    ])

    header = '''/**
 * eforge（集成工造）内容包英文词条。
 *
 * 上游 DSPONLINE 的 `legacyTranslations.ts` / `catalogEnglish.ts` 只覆盖原版物品、
 * 建筑、科技与星球；本包新增的 `ef_*` 条目全部缺席，英文模式下会整屏中文。
 * 本文件按 **id** 键控补齐名称（中文改名不会让译文失效），描述按中文原文键控。
 *
 * 只在 `locale === "en"` 时被动态 import，因此不增加中文首屏体积。
 */
import { EFORGE_BUILDINGS } from "../eforge/content/buildings";
import { EFORGE_ITEMS, EFORGE_MISC_DERIVED_ITEMS, EFORGE_PENDING_SOURCE_ITEMS } from "../eforge/content/items";
import { EFORGE_TECHNOLOGIES } from "../eforge/content/technologies";
import { registerCatalogEnglish } from "./legacyTranslations";

'''

    footer = '''

interface NamedDefinition {
  id: string;
  name: string;
  shortName?: string;
  description?: string;
}

function collectNames(entries: (readonly [string, string])[], names: Record<string, string>,
  definitions: readonly NamedDefinition[], label: string): number {
  let missing = 0;
  for (const definition of definitions) {
    const translation = names[definition.id];
    if (!translation) {
      missing += 1;
      continue;
    }
    entries.push([definition.name, translation]);
    if (definition.shortName && BUILDING_SHORT_NAMES_EN[definition.shortName]) {
      entries.push([definition.shortName, BUILDING_SHORT_NAMES_EN[definition.shortName]]);
    }
  }
  if (missing > 0 && typeof console !== "undefined") {
    console.warn(`[eforge-i18n] ${label}: ${missing} 项缺少英文名（已保留中文）`);
  }
  return missing;
}

/**
 * 把 eforge 内容包词条注册进运行时翻译表，与上游词条共用同一张 Map。
 * 返回缺失条目数，便于测试断言"全量覆盖"。
 */
export function registerEforgeEnglish(): number {
  const entries: (readonly [string, string])[] = [];

  let missing = 0;
  missing += collectNames(entries, ITEM_NAMES_EN, EFORGE_ITEMS, "items");
  missing += collectNames(entries, ITEM_NAMES_EN, EFORGE_MISC_DERIVED_ITEMS, "misc items");
  missing += collectNames(entries, ITEM_NAMES_EN, EFORGE_PENDING_SOURCE_ITEMS, "pending items");
  missing += collectNames(entries, BUILDING_NAMES_EN, EFORGE_BUILDINGS, "buildings");
  missing += collectNames(entries, TECHNOLOGY_NAMES_EN, EFORGE_TECHNOLOGIES, "technologies");

  for (const [source, translation] of Object.entries(CATEGORY_NAMES_EN)) entries.push([source, translation]);
  for (const [source, translation] of Object.entries(DESCRIPTION_NAMES_EN)) entries.push([source, translation]);
  for (const [source, translation] of Object.entries(REGION_TERMS_EN)) entries.push([source, translation]);
  for (const [source, translation] of Object.entries(EFORGE_UI_EN)) entries.push([source, translation]);

  registerCatalogEnglish(entries);
  return missing;
}

/** 供测试直接读取，不触发注册。 */
export const EFORGE_EN_DICTIONARIES = {
  items: ITEM_NAMES_EN,
  buildings: BUILDING_NAMES_EN,
  buildingShortNames: BUILDING_SHORT_NAMES_EN,
  technologies: TECHNOLOGY_NAMES_EN,
  categories: CATEGORY_NAMES_EN,
  descriptions: DESCRIPTION_NAMES_EN,
  regions: REGION_TERMS_EN,
} as const;
'''

    out = header + body + footer
    OUT.write_text(out, encoding="utf-8", newline="\n")
    print(f"written {OUT.relative_to(ROOT)} ({len(out)} chars)")


if __name__ == "__main__":
    main()
