import 'package:flutter/material.dart';

import 'data/products_repo.dart';
import 'screens/product_edit_screen.dart';

void main() {
  final repo = FakeProductsRepo(const [
    Product(id: 'water', name: 'Water 500 ml', priceIqd: 250),
    Product(id: 'samoon', name: 'Samoon', priceIqd: 500),
  ]);
  runApp(ShopApp(repo: repo));
}

class ShopApp extends StatelessWidget {
  const ShopApp({super.key, required this.repo});

  final ProductsRepo repo;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Shop',
      theme: ThemeData(colorSchemeSeed: const Color(0xFF2E6B4F)),
      home: ProductsScreen(repo: repo),
    );
  }
}

class ProductsScreen extends StatelessWidget {
  const ProductsScreen({super.key, required this.repo});

  final ProductsRepo repo;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Products')),
      body: FutureBuilder<List<Product>>(
        future: repo.all(),
        builder: (context, snap) {
          final items = snap.data ?? const <Product>[];
          return ListView(
            children: [
              for (final p in items)
                ListTile(
                  title: Text(p.name),
                  trailing: Text('${p.priceIqd} IQD'),
                  onTap: () => Navigator.push(
                    context,
                    MaterialPageRoute<void>(builder: (_) => ProductEditScreen(repo: repo, product: p)),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}
