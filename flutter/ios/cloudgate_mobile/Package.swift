// swift-tools-version: 5.9

import PackageDescription

let package = Package(
  name: "cloudgate_mobile",
  platforms: [.iOS(.v15)],
  products: [
    .library(name: "cloudgate-mobile", targets: ["cloudgate_mobile"])
  ],
  dependencies: [
    .package(name: "FlutterFramework", path: "../FlutterFramework")
  ],
  targets: [
    .target(
      name: "cloudgate_mobile",
      dependencies: [
        .product(name: "FlutterFramework", package: "FlutterFramework")
      ]
    )
  ]
)
