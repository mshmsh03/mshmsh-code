import 'package:flutter/material.dart';

import '../data/products_repo.dart';

/// Edit one product's name and price. Opened from the products list.
class ProductEditScreen extends StatefulWidget {
  const ProductEditScreen({super.key, required this.repo, required this.product});

  final ProductsRepo repo;
  final Product product;

  @override
  State<ProductEditScreen> createState() => _ProductEditScreenState();
}

class _ProductEditScreenState extends State<ProductEditScreen> {
  late final TextEditingController _name = TextEditingController(text: widget.product.name);
  late final TextEditingController _price =
      TextEditingController(text: widget.product.priceIqd.toString());
  bool _saving = false;

  @override
  void dispose() {
    _name.dispose();
    _price.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final price = int.tryParse(_price.text.trim());
    if (_name.text.trim().isEmpty || price == null || price < 0) return;
    setState(() => _saving = true);
    await widget.repo.update(widget.product.copyWith(name: _name.text.trim(), priceIqd: price));
    if (!mounted) return;
    Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Edit product')),
      body: Padding(
        padding: const EdgeInsetsDirectional.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(controller: _name, decoration: const InputDecoration(labelText: 'Name')),
            const SizedBox(height: 12),
            TextField(
              controller: _price,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'Price (IQD)'),
            ),
            const SizedBox(height: 24),
            FilledButton(
              onPressed: _saving ? null : _save,
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
  }
}
