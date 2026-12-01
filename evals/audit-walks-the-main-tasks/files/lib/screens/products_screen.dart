import 'package:flutter/material.dart';

import '../data/till_repo.dart';

/// The list of products on the till. Long-press a product to remove it.
class ProductsScreen extends StatefulWidget {
  const ProductsScreen({super.key, required this.repo});

  final TillRepo repo;

  @override
  State<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends State<ProductsScreen> {
  late Future<List<Product>> _products = widget.repo.products();

  Future<void> _delete(Product p) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Are you sure?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('No')),
          TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Yes')),
        ],
      ),
    );
    if (ok != true) return;
    await widget.repo.deleteProduct(p.id);
    setState(() => _products = widget.repo.products());
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Products')),
      body: FutureBuilder<List<Product>>(
        future: _products,
        builder: (context, snap) {
          final items = snap.data ?? const <Product>[];
          return ListView(
            children: [
              for (final p in items)
                ListTile(
                  title: Text(p.name),
                  subtitle: Text(p.category),
                  trailing: Text('${p.priceIqd} IQD'),
                  onLongPress: () => _delete(p),
                ),
            ],
          );
        },
      ),
    );
  }
}
